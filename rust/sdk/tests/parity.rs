use compose_core::{
    CallOptions, Endpoint, EndpointConfig, HttpClient, HttpRequest, HttpResponse, MemoryScope,
    PaymentMode, SdkConfig, API_URL, CHANNELS_URL, CONNECTORS_URL,
};
use compose_sdk::{channels, inference, manowar, memory, x402, ComposeSdk};
use serde_json::json;
use std::cell::RefCell;
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::rc::Rc;

#[test]
fn facade_uses_canonical_endpoint_defaults() {
    let sdk = ComposeSdk::default();
    assert_eq!(sdk.endpoints().api, "https://api.compose.market");
    assert_eq!(sdk.endpoints().channels, "https://services.compose.market");
    assert_eq!(sdk.endpoints().connectors, CONNECTORS_URL);

    let request = sdk.inference().prepare(inference::responses_create());
    assert_eq!(request.method, "POST");
    assert_eq!(request.path, "/v1/responses");
    assert_eq!(request.url, "https://api.compose.market/v1/responses");
}

#[test]
fn inference_execution_is_responses_only() {
    let banned = [
        "/v1/chat",
        "/v1/embeddings",
        "/v1/images",
        "/v1/audio",
        "/v1/videos",
        "/api/inference",
    ];

    for operation in inference::all() {
        for banned_path in banned {
            assert!(
                !operation.path.contains(banned_path),
                "legacy inference route leaked into Rust: {:?}",
                operation
            );
        }
    }

    let executions: Vec<_> = inference::all()
        .iter()
        .filter(|operation| {
            operation.method == "POST"
                && operation.path.starts_with("/v1/")
                && !operation.path.starts_with("/v1/models")
                && !operation.path.starts_with("/v1/modalities")
                && !operation.path.contains("/cancel")
        })
        .map(|operation| operation.path)
        .collect();

    assert_eq!(executions, ["/v1/responses"]);
}

#[test]
fn public_routes_exclude_product_local_surface() {
    for operation in all_operations() {
        assert!(
            !operation.path.contains("/mesh/") && operation.path != "/mesh",
            "product-local route leaked into Rust SDK: {:?}",
            operation
        );
    }
}

#[test]
fn connectors_are_direct_worker_routes() {
    let config = EndpointConfig::default();
    for operation in manowar::all() {
        if operation.path == "/"
            || operation.path.starts_with("/mcps")
            || operation.path.starts_with("/accounts")
            || operation.path.starts_with("/onchain")
        {
            assert_eq!(operation.endpoint, Endpoint::Connectors);
            let request = compose_core::prepare(operation, &config);
            assert!(request
                .url
                .starts_with("https://connectors.compose.market/"));
            assert!(!request.url.contains("connectors.compose.market/connectors"));
            assert!(!request.url.contains("/api/mcps"));
            assert!(!request.url.contains("/api/onchain"));
            assert!(!request.url.contains("/backpack"));
            assert!(!request.url.contains("/onchain/plugins"));
        }
    }
}

#[test]
fn agent_stream_prepare_substitutes_path_params() {
    let sdk = ComposeSdk::new(SdkConfig {
        key: Some("compose-jwt-agent".to_string()),
        user_address: Some("0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD".to_string()),
        network: Some("eip155:43113".to_string()),
        ..SdkConfig::default()
    });

    let request = sdk
        .manowar()
        .prepare_json_with_path(
            manowar::stream_create(),
            &[("walletAddress", "0xAgent/needs encoding")],
            json!({
                "message": "hi",
                "threadId": "thread_1",
                "userAddress": "0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD",
            }),
            CallOptions::default(),
        )
        .expect("agent stream request should prepare");

    assert_eq!(request.method, "POST");
    assert_eq!(request.path, "/agent/0xAgent%2Fneeds%20encoding/stream");
    assert_eq!(
        request.url,
        "https://api.compose.market/agent/0xAgent%2Fneeds%20encoding/stream"
    );
    assert_eq!(
        request.headers.get("authorization").map(String::as_str),
        Some("Bearer compose-jwt-agent")
    );
}

#[test]
fn route_matrix_matches_public_contract() {
    assert!(inference::all()
        .iter()
        .all(|operation| operation.endpoint == Endpoint::Api));
    assert!(x402::all()
        .iter()
        .all(|operation| operation.endpoint == Endpoint::Api));
    assert!(memory::all()
        .iter()
        .all(|operation| operation.endpoint == Endpoint::Api));
    assert!(channels::all()
        .iter()
        .all(|operation| operation.endpoint == Endpoint::Channels));

    for operation in manowar::all() {
        match operation.path {
            path if path == "/"
                || path.starts_with("/mcps")
                || path.starts_with("/accounts")
                || path.starts_with("/onchain") =>
            {
                assert_eq!(operation.endpoint, Endpoint::Connectors);
            }
            _ => assert_eq!(operation.endpoint, Endpoint::Api),
        }
    }
}

#[test]
fn generated_wire_clients_exist_for_each_openapi_spec() {
    let _ = inference::wire::Client::new(API_URL);
    let _ = x402::wire::Client::new(API_URL);
    let _ = memory::wire::Client::new(API_URL);
    let _ = manowar::wire::Client::new(API_URL);
    let _ = manowar::wire::Client::new(CONNECTORS_URL);
    let _ = channels::wire::Client::new(CHANNELS_URL);
}

#[test]
fn channels_wire_contract_exposes_global_local_scope_split() {
    use channels::wire::types;

    assert_eq!(types::ChannelScope::Global.to_string(), "global");
    assert_eq!(types::ChannelScope::Local.to_string(), "local");

    let link: types::ChannelLinkRequest = serde_json::from_value(json!({
        "agentWallet": "0x0000000000000000000000000000000000000002",
        "scope": "local",
        "haiId": "hai_channel_1"
    }))
    .expect("link request must deserialize local scope");
    assert_eq!(link.scope, Some(types::ChannelScope::Local));
    assert_eq!(link.hai_id.as_deref(), Some("hai_channel_1"));
    let link_json = serde_json::to_value(&link).expect("link request must serialize");
    assert_eq!(link_json["scope"], "local");
    assert_eq!(link_json["haiId"], "hai_channel_1");

    let response: types::ChannelLinkResponse = serde_json::from_value(json!({
        "code": "code",
        "channel": "telegram",
        "userAddress": "0x1111111111111111111111111111111111111111",
        "agentWallet": "0x0000000000000000000000000000000000000002",
        "scope": "local",
        "haiId": "hai_channel_1",
        "createdAt": 1,
        "expiresAt": 2
    }))
    .expect("link response must deserialize local scope");
    assert_eq!(response.scope, types::ChannelScope::Local);
    assert_eq!(response.hai_id.as_deref(), Some("hai_channel_1"));
    assert!(serde_json::from_value::<types::ChannelLinkResponse>(json!({
        "code": "code",
        "channel": "telegram",
        "userAddress": "0x1111111111111111111111111111111111111111",
        "agentWallet": "0x0000000000000000000000000000000000000002",
        "createdAt": 1,
        "expiresAt": 2
    }))
    .is_err());

    let route: types::ChannelRoute = serde_json::from_value(json!({
        "id": "telegram:local:hai_channel_1:0x1111111111111111111111111111111111111111:0x0000000000000000000000000000000000000002:account:thread",
        "channel": "telegram",
        "userAddress": "0x1111111111111111111111111111111111111111",
        "agentWallet": "0x0000000000000000000000000000000000000002",
        "scope": "local",
        "haiId": "hai_channel_1",
        "accountId": "account",
        "threadId": "thread",
        "createdAt": 1,
        "updatedAt": 2
    }))
    .expect("channel route must deserialize local scope");
    assert_eq!(route.scope, types::ChannelScope::Local);
    assert_eq!(route.hai_id.as_deref(), Some("hai_channel_1"));

    let _status = channels::wire::Client::new(CHANNELS_URL)
        .status()
        .channel(types::ChannelName::Telegram)
        .user_address("0x1111111111111111111111111111111111111111")
        .agent_wallet("0x0000000000000000000000000000000000000002")
        .scope(types::ChannelScope::Local)
        .hai_id("hai_channel_1");
}

#[test]
fn rust_core_does_not_expose_runtime_endpoint_config() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let core = fs::read_to_string(root.join("core/src/lib.rs")).expect("core source exists");
    let spec = fs::read_to_string(root.join("core/src/spec.rs")).expect("spec source exists");

    assert!(!core.contains("RUNTIME_URL"));
    assert!(!core.contains("Endpoint::Runtime"));
    assert!(!core.contains("pub runtime:"));
    assert!(!spec.contains("=> \"Runtime\""));
}

#[test]
fn responses_prepare_matches_ts_header_contract_and_x402_suppression() {
    let sdk = ComposeSdk::new(SdkConfig {
        key: Some("compose-jwt-abc".to_string()),
        user_address: Some("0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD".to_string()),
        network: Some("eip155:43113".to_string()),
        ..SdkConfig::default()
    });

    let request = sdk
        .inference()
        .prepare_json(
            inference::responses_create(),
            json!({
                "model": "gpt-4.1-mini",
                "input": "hi",
                "stream": false,
            }),
            CallOptions {
                x402_max_amount_wei: Some("001000000".to_string()),
                idempotency_key: Some("idem_abc123".to_string()),
                run_id: Some("run_123".to_string()),
                ..CallOptions::default()
            },
        )
        .expect("responses request should prepare");

    assert_eq!(request.method, "POST");
    assert_eq!(request.path, "/v1/responses");
    assert_eq!(request.url, "https://api.compose.market/v1/responses");
    assert_eq!(
        request.headers.get("authorization").map(String::as_str),
        Some("Bearer compose-jwt-abc")
    );
    assert_eq!(
        request
            .headers
            .get("x-session-user-address")
            .map(String::as_str),
        Some("0xabcdefabcdefabcdefabcdefabcdefabcdefabcd")
    );
    assert_eq!(
        request.headers.get("x-network-id").map(String::as_str),
        Some("eip155:43113")
    );
    assert_eq!(
        request
            .headers
            .get("x-x402-max-amount-wei")
            .map(String::as_str),
        Some("1000000")
    );
    assert_eq!(
        request.headers.get("x-idempotency-key").map(String::as_str),
        Some("idem_abc123")
    );
    assert_eq!(
        request.headers.get("x-run-id").map(String::as_str),
        Some("run_123")
    );
    assert!(request.headers.contains_key("user-agent"));
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(request.body.as_deref().expect("json body"))
            .expect("body is json"),
        json!({
            "model": "gpt-4.1-mini",
            "input": "hi",
            "stream": false,
        })
    );

    let x402 = sdk
        .inference()
        .prepare_json(
            inference::responses_create(),
            json!({ "model": "gpt-4.1-mini", "input": "hi", "stream": false }),
            CallOptions {
                payment_mode: PaymentMode::X402,
                payment_signature: Some("already-signed".to_string()),
                x402_max_amount_wei: Some("1000000".to_string()),
                ..CallOptions::default()
            },
        )
        .expect("x402 request should prepare");

    assert_eq!(x402.headers.get("authorization"), None);
    assert_eq!(
        x402.headers.get("payment-signature").map(String::as_str),
        Some("already-signed")
    );
}

#[test]
fn non_json_prepare_matches_ts_header_contract_without_content_type() {
    let sdk = ComposeSdk::new(SdkConfig {
        key: Some("compose-jwt-session".to_string()),
        user_address: Some("0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD".to_string()),
        network: Some("eip155:43113".to_string()),
        ..SdkConfig::default()
    });

    let request = sdk
        .x402()
        .prepare_call(x402::session_get_active(), CallOptions::default())
        .expect("session request should prepare");

    assert_eq!(request.method, "GET");
    assert_eq!(request.path, "/api/session");
    assert_eq!(request.url, "https://api.compose.market/api/session");
    assert_eq!(
        request.headers.get("authorization").map(String::as_str),
        Some("Bearer compose-jwt-session")
    );
    assert_eq!(request.headers.get("content-type"), None);
    assert_eq!(
        request
            .headers
            .get("x-session-user-address")
            .map(String::as_str),
        Some("0xabcdefabcdefabcdefabcdefabcdefabcdefabcd")
    );
    assert_eq!(
        request.headers.get("x-network-id").map(String::as_str),
        Some("eip155:43113")
    );
}

#[test]
fn responses_execute_retries_payment_required_with_x402_signature() {
    let seen = Rc::new(RefCell::new(Vec::<HttpRequest>::new()));
    let transport = RecordingTransport {
        seen: seen.clone(),
        responses: vec![
            HttpResponse {
                status: 402,
                headers: [(
                    "payment-required".to_string(),
                    encode_payment_required(json!({
                        "x402Version": 2,
                        "resource": {
                            "url": "https://api.compose.market/v1/responses",
                            "description": "test",
                            "mimeType": "application/json"
                        },
                        "accepts": [{
                            "scheme": "upto",
                            "network": "eip155:43113",
                            "amount": "1000000",
                            "asset": "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
                            "payTo": "0xMerchant",
                            "maxTimeoutSeconds": 300
                        }]
                    })),
                )]
                .into(),
                body: Some(r#"{"error":"Payment required"}"#.to_string()),
            },
            HttpResponse {
                status: 200,
                headers: [
                    ("x-request-id".to_string(), "req_123".to_string()),
                    (
                        "x-session-budget-remaining".to_string(),
                        "990000".to_string(),
                    ),
                    (
                        "x-session-invalid".to_string(),
                        "budget_exhausted".to_string(),
                    ),
                    (
                        "x-receipt".to_string(),
                        r#"{"id":"rcpt_1","amount":"1000000"}"#.to_string(),
                    ),
                ]
                .into(),
                body: Some(r#"{"id":"resp_1","object":"response"}"#.to_string()),
            },
        ],
    };
    let mut client = HttpClient::new(
        SdkConfig {
            key: Some("compose-jwt-abc".to_string()),
            user_address: Some("0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD".to_string()),
            network: Some("eip155:43113".to_string()),
            ..SdkConfig::default()
        },
        transport,
    )
    .with_x402_signer(|input| {
        assert_eq!(input.method, "POST");
        assert_eq!(input.path, "/v1/responses");
        assert_eq!(input.url, "https://api.compose.market/v1/responses");
        assert_eq!(input.max_amount_wei.as_deref(), Some("1000000"));
        assert_eq!(
            input.user_address.as_deref(),
            Some("0xabcdefabcdefabcdefabcdefabcdefabcdefabcd")
        );
        assert_eq!(input.network.as_deref(), Some("eip155:43113"));
        assert_eq!(
            input.payment_required["resource"]["url"],
            "https://api.compose.market/v1/responses"
        );
        Ok("signed-x402-payload".to_string())
    });

    let completion = client
        .execute_json(
            inference::responses_create(),
            json!({ "model": "gpt-4.1-mini", "input": "hi", "stream": false }),
            CallOptions {
                x402_max_amount_wei: Some("1000000".to_string()),
                idempotency_key: Some("idem_abc123".to_string()),
                ..CallOptions::default()
            },
        )
        .expect("x402 retry should succeed");

    assert_eq!(completion.data["id"], "resp_1");
    assert_eq!(completion.request_id.as_deref(), Some("req_123"));
    assert_eq!(completion.budget_remaining.as_deref(), Some("990000"));
    assert_eq!(
        completion.session_invalid_reason.as_deref(),
        Some("budget_exhausted")
    );
    assert_eq!(completion.receipt["id"], "rcpt_1");

    let seen = seen.borrow();
    assert_eq!(seen.len(), 2);
    assert_eq!(
        seen[0].headers.get("authorization").map(String::as_str),
        Some("Bearer compose-jwt-abc")
    );
    assert_eq!(
        seen[0].headers.get("x-idempotency-key").map(String::as_str),
        Some("idem_abc123")
    );
    assert_eq!(seen[1].headers.get("authorization"), None);
    assert_eq!(
        seen[1].headers.get("payment-signature").map(String::as_str),
        Some("signed-x402-payload")
    );
    assert_eq!(
        seen[1]
            .headers
            .get("x-x402-max-amount-wei")
            .map(String::as_str),
        Some("1000000")
    );
    assert_eq!(
        seen[1]
            .headers
            .get("x-session-user-address")
            .map(String::as_str),
        Some("0xabcdefabcdefabcdefabcdefabcdefabcdefabcd")
    );
}

#[test]
fn responses_execute_suppresses_invalid_key_before_x402_retry() {
    let seen = Rc::new(RefCell::new(Vec::<HttpRequest>::new()));
    let transport = RecordingTransport {
        seen: seen.clone(),
        responses: vec![
            HttpResponse {
                status: 401,
                headers: BTreeMap::new(),
                body: Some(
                    r#"{"error":{"code":"invalid_key","message":"Compose Key expired"}}"#
                        .to_string(),
                ),
            },
            HttpResponse {
                status: 402,
                headers: [(
                    "payment-required".to_string(),
                    encode_payment_required(json!({
                        "x402Version": 2,
                        "resource": {
                            "url": "https://api.compose.market/v1/responses",
                            "description": "test",
                            "mimeType": "application/json"
                        },
                        "accepts": [{
                            "scheme": "upto",
                            "network": "eip155:43113",
                            "amount": "1000000",
                            "asset": "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
                            "payTo": "0xMerchant",
                            "maxTimeoutSeconds": 300
                        }]
                    })),
                )]
                .into(),
                body: Some(r#"{"error":"Payment required"}"#.to_string()),
            },
            HttpResponse {
                status: 200,
                headers: BTreeMap::new(),
                body: Some(r#"{"id":"resp_after_invalid_key","object":"response"}"#.to_string()),
            },
        ],
    };
    let mut client = HttpClient::new(
        SdkConfig {
            key: Some("compose-expired".to_string()),
            user_address: Some("0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD".to_string()),
            network: Some("eip155:43113".to_string()),
            ..SdkConfig::default()
        },
        transport,
    )
    .with_x402_signer(|input| {
        assert_eq!(input.path, "/v1/responses");
        Ok("signed-after-invalid-key".to_string())
    });

    let completion = client
        .execute_json(
            inference::responses_create(),
            json!({ "model": "gpt-4.1-mini", "input": "hi", "stream": false }),
            CallOptions {
                x402_max_amount_wei: Some("1000000".to_string()),
                ..CallOptions::default()
            },
        )
        .expect("invalid key should fall back to raw x402");

    assert_eq!(completion.data["id"], "resp_after_invalid_key");
    let seen = seen.borrow();
    assert_eq!(seen.len(), 3);
    assert_eq!(
        seen[0].headers.get("authorization").map(String::as_str),
        Some("Bearer compose-expired")
    );
    assert_eq!(seen[1].headers.get("authorization"), None);
    assert_eq!(seen[1].headers.get("payment-signature"), None);
    assert_eq!(seen[2].headers.get("authorization"), None);
    assert_eq!(
        seen[2].headers.get("payment-signature").map(String::as_str),
        Some("signed-after-invalid-key")
    );
}

#[test]
fn responses_stream_finalization_is_core_owned() {
    let terminal_output = json!([
        {
            "id": "rs_plan",
            "type": "reasoning",
            "status": "completed",
            "summary": [{ "type": "summary_text", "text": "Use both tools." }]
        },
        {
            "id": "msg_answer",
            "type": "message",
            "status": "completed",
            "role": "assistant",
            "content": [{ "type": "output_text", "text": "Hello, world!", "annotations": [] }]
        },
        {
            "id": "fc_weather",
            "type": "function_call",
            "status": "completed",
            "call_id": "call_weather",
            "name": "weather",
            "arguments": "{\"city\":\"Rome\"}"
        },
        {
            "id": "fc_time",
            "type": "function_call",
            "status": "completed",
            "call_id": "call_time",
            "name": "time",
            "arguments": "{\"city\":\"Tokyo\"}"
        }
    ]);
    let stream = [
        sse_json(
            None,
            json!({
                "type": "response.created",
                "response": {
                    "id": "resp_stream",
                    "object": "response",
                    "created_at": 1,
                    "status": "in_progress",
                    "model": "gpt-4.1-mini",
                    "output": []
                }
            }),
        ),
        sse_json(
            None,
            json!({
                "type": "response.output_text.delta",
                "response_id": "resp_stream",
                "delta": "Hello"
            }),
        ),
        sse_json(
            None,
            json!({
                "type": "response.output_text.delta",
                "response_id": "resp_stream",
                "delta": ", world!"
            }),
        ),
        sse_json(
            None,
            json!({
                "type": "response.reasoning_summary_text.delta",
                "response_id": "resp_stream",
                "item_id": "rs_plan",
                "output_index": 0,
                "summary_index": 0,
                "delta": "Use both tools."
            }),
        ),
        sse_json(
            None,
            json!({
                "type": "response.output_item.added",
                "response_id": "resp_stream",
                "output_index": 2,
                "item": {
                    "id": "fc_weather",
                    "type": "function_call",
                    "status": "in_progress",
                    "call_id": "call_weather",
                    "name": "weather",
                    "arguments": ""
                }
            }),
        ),
        sse_json(
            None,
            json!({
                "type": "response.output_item.added",
                "response_id": "resp_stream",
                "output_index": 3,
                "item": {
                    "id": "fc_time",
                    "type": "function_call",
                    "status": "in_progress",
                    "call_id": "call_time",
                    "name": "time",
                    "arguments": ""
                }
            }),
        ),
        sse_json(None, json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_stream", "item_id": "fc_weather", "output_index": 2, "delta": "{\"city\":" })),
        sse_json(None, json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_stream", "item_id": "fc_time", "output_index": 3, "delta": "{\"city\":" })),
        sse_json(None, json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_stream", "item_id": "fc_weather", "output_index": 2, "delta": "\"Rome\"}" })),
        sse_json(None, json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_stream", "item_id": "fc_time", "output_index": 3, "delta": "\"Tokyo\"}" })),
        sse_json(None, json!({ "type": "response.function_call_arguments.done", "response_id": "resp_stream", "item_id": "fc_weather", "output_index": 2, "name": "weather", "arguments": "{\"city\":\"Rome\"}" })),
        sse_json(None, json!({ "type": "response.function_call_arguments.done", "response_id": "resp_stream", "item_id": "fc_time", "output_index": 3, "name": "time", "arguments": "{\"city\":\"Tokyo\"}" })),
        sse_json(
            None,
            json!({
                "type": "response.completed",
                "response": {
                    "id": "resp_stream",
                    "object": "response",
                    "created_at": 1,
                    "status": "completed",
                    "model": "gpt-4.1-mini",
                    "output": terminal_output,
                    "usage": { "input_tokens": 10, "output_tokens": 20, "total_tokens": 30 }
                }
            }),
        ),
        sse_json(
            Some("receipt"),
            json!({
                "user": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
                "runId": "run_stream_test",
                "duration": "12s",
                "bills": [{
                    "agent": "Test Agent",
                    "agentWallet": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                    "depth": 0,
                    "model": "gpt-4.1-mini",
                    "tokens": { "input": 10, "output": 20 },
                    "tools": ["models_call"],
                    "total": "0.012345 USDC",
                    "duration": "12s"
                }]
            }),
        ),
        "data: [DONE]\n\n".to_string(),
    ]
    .join("");

    let final_result =
        compose_core::stream::finalize_responses(&stream, "gpt-4.1-mini", Some("req_stream_test"))
            .expect("stream finalization should succeed");

    assert_eq!(
        final_result
            .events
            .iter()
            .filter_map(|event| match event {
                compose_core::stream::ModelEvent::TextDelta { delta, .. } => Some(delta.as_str()),
                _ => None,
            })
            .collect::<String>(),
        "Hello, world!"
    );
    assert_eq!(final_result.reasoning, "Use both tools.");
    assert_eq!(
        final_result.tool_calls,
        [
            compose_core::stream::ToolCall {
                id: "call_time".to_string(),
                item_id: Some("fc_time".to_string()),
                call_id: Some("call_time".to_string()),
                name: "time".to_string(),
                arguments: "{\"city\":\"Tokyo\"}".to_string(),
            },
            compose_core::stream::ToolCall {
                id: "call_weather".to_string(),
                item_id: Some("fc_weather".to_string()),
                call_id: Some("call_weather".to_string()),
                name: "weather".to_string(),
                arguments: "{\"city\":\"Rome\"}".to_string(),
            },
        ]
    );
    assert_eq!(final_result.request_id.as_deref(), Some("req_stream_test"));
    assert_eq!(final_result.response["id"], "resp_stream");
    assert_eq!(final_result.response["status"], "completed");
    assert_eq!(final_result.response["model"], "gpt-4.1-mini");
    assert_eq!(final_result.response["output"], terminal_output);
    assert_eq!(final_result.response["usage"]["input_tokens"], 10);
    assert_eq!(final_result.receipt["runId"], "run_stream_test");
    assert_eq!(final_result.receipt["bills"][0]["agent"], "Test Agent");
    assert_eq!(final_result.receipt["bills"][0]["tokens"]["input"], 10);
}

#[test]
fn agent_stream_finalization_is_core_owned() {
    let stream = [
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.start",
                "id": "model:call-1",
                "ts": 1,
                "model": "gpt-4.1-mini",
                "status": "running"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.reasoning.delta",
                "id": "reasoning:call-1",
                "ts": 2,
                "delta": "Planning"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.reasoning.delta",
                "id": "reasoning:call-1",
                "ts": 3,
                "delta": " approach"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.reasoning.done",
                "id": "reasoning:call-1",
                "ts": 4,
                "status": "completed",
                "text": "Planning approach"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.text.delta",
                "id": "text:call-1",
                "ts": 5,
                "delta": "Here are"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.text.delta",
                "id": "text:call-1",
                "ts": 6,
                "delta": " the results."
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.tool.delta",
                "id": "tool:call_weather",
                "ts": 7,
                "toolCallId": "call_weather",
                "callId": "call_weather",
                "name": "weather",
                "arguments": "{\"city\":"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.tool.done",
                "id": "tool:call_weather",
                "ts": 8,
                "toolCallId": "call_weather",
                "callId": "call_weather",
                "name": "weather",
                "arguments": "{\"city\":\"Rome\"}"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.asset",
                "id": "asset:image:call-1:0",
                "ts": 9,
                "outputIndex": 0,
                "status": "completed",
                "asset": {
                    "kind": "image",
                    "outputIndex": 0,
                    "mimeType": "image/png",
                    "base64": "aGk=",
                    "inline": true
                }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.status",
                "id": "model:call-1",
                "ts": 10,
                "status": "in_progress",
                "phase": "generating"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.done",
                "id": "model:call-1",
                "ts": 11,
                "status": "completed",
                "usage": { "input_tokens": 10, "output_tokens": 20, "total_tokens": 30 }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.run",
                "id": "run:run_1",
                "ts": 12,
                "kind": "run",
                "status": "running",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "run:run_1"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.tool",
                "id": "tool:call_weather",
                "ts": 13,
                "kind": "tool",
                "status": "running",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "tool:call_weather",
                "name": "web_search",
                "target": {
                    "kind": "tool",
                    "id": "call_weather",
                    "name": "web_search",
                    "target": "web_search",
                    "summary": "query: cats"
                },
                "payload": { "toolCallId": "call_weather", "input": { "query": "cats" } }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.tool",
                "id": "tool:call_weather",
                "ts": 14,
                "kind": "tool",
                "status": "completed",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "tool:call_weather",
                "name": "web_search",
                "target": {
                    "kind": "tool",
                    "id": "call_weather",
                    "name": "web_search",
                    "target": "web_search",
                    "summary": "query: cats"
                },
                "payload": {
                    "toolCallId": "call_weather",
                    "input": { "query": "cats" },
                    "output": ["r1", "r2", "r3"],
                    "message": "3 results"
                }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.tool",
                "id": "tool:call_broken",
                "ts": 15,
                "kind": "tool",
                "status": "failed",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "tool:call_broken",
                "name": "broken_search",
                "target": {
                    "kind": "tool",
                    "id": "call_broken",
                    "name": "broken_search",
                    "target": "broken_search",
                    "summary": "always fails"
                },
                "payload": {
                    "toolCallId": "call_broken",
                    "input": { "query": "void" },
                    "error": "boom"
                }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.run",
                "id": "run:run_1",
                "ts": 16,
                "kind": "run",
                "status": "completed",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "run:run_1",
                "payload": {
                    "agent": {
                        "walletAddress": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                        "name": "Test Agent",
                        "model": "gpt-4.1-mini",
                        "creatorFee": 1
                    },
                    "usage": { "input_tokens": 10, "output_tokens": 20, "total_tokens": 30 }
                }
            }),
        ),
        sse_json(
            Some("receipt"),
            json!({
                "user": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
                "runId": "run_agent_receipt",
                "duration": "1s",
                "bills": []
            }),
        ),
        "data: [DONE]\n\n".to_string(),
    ]
    .join("");

    let final_result = compose_core::stream::finalize_run(&stream, Some("req_agent_1"))
        .expect("agent stream finalization should succeed");

    assert_eq!(final_result.text, "Here are the results.");
    assert_eq!(final_result.request_id.as_deref(), Some("req_agent_1"));
    assert_eq!(final_result.receipt["runId"], "run_agent_receipt");

    assert_eq!(final_result.tool_calls.len(), 2);
    assert_eq!(final_result.tool_calls[0].tool_name, "web_search");
    assert_eq!(final_result.tool_calls[0].display_name.as_deref(), Some("web_search"));
    assert_eq!(final_result.tool_calls[0].target_kind.as_deref(), Some("tool"));
    assert_eq!(final_result.tool_calls[0].target.as_deref(), Some("web_search"));
    assert_eq!(final_result.tool_calls[0].summary.as_deref(), Some("3 results"));
    assert!(!final_result.tool_calls[0].failed);
    assert_eq!(final_result.tool_calls[0].error, None);
    assert_eq!(final_result.tool_calls[1].tool_name, "broken_search");
    assert_eq!(final_result.tool_calls[1].summary.as_deref(), Some("always fails"));
    assert!(final_result.tool_calls[1].failed);
    assert_eq!(final_result.tool_calls[1].error.as_deref(), Some("boom"));

    let model_events: Vec<&compose_core::stream::ModelEvent> = final_result
        .events
        .iter()
        .filter_map(|event| match event {
            compose_core::stream::RunEvent::Model(model_event) => Some(model_event),
            _ => None,
        })
        .collect();
    assert_eq!(model_events.len(), 11);
    assert_eq!(
        model_events[0],
        &compose_core::stream::ModelEvent::Start {
            response_id: Some("model:call-1".to_string()),
            model: Some("gpt-4.1-mini".to_string()),
        }
    );
    assert_eq!(
        model_events[1],
        &compose_core::stream::ModelEvent::ReasoningDelta {
            response_id: None,
            delta: "Planning".to_string(),
        }
    );
    assert_eq!(
        model_events[2],
        &compose_core::stream::ModelEvent::ReasoningDelta {
            response_id: None,
            delta: " approach".to_string(),
        }
    );
    assert_eq!(
        model_events[3],
        &compose_core::stream::ModelEvent::ReasoningDone {
            response_id: None,
            text: "Planning approach".to_string(),
        }
    );
    assert_eq!(
        model_events[4],
        &compose_core::stream::ModelEvent::TextDelta {
            response_id: None,
            delta: "Here are".to_string(),
        }
    );
    assert_eq!(
        model_events[5],
        &compose_core::stream::ModelEvent::TextDelta {
            response_id: None,
            delta: " the results.".to_string(),
        }
    );
    assert_eq!(
        model_events[6],
        &compose_core::stream::ModelEvent::ToolDelta {
            response_id: None,
            tool_call_id: "call_weather".to_string(),
            item_id: None,
            call_id: Some("call_weather".to_string()),
            name: Some("weather".to_string()),
            arguments: Some("{\"city\":".to_string()),
        }
    );
    assert_eq!(
        model_events[7],
        &compose_core::stream::ModelEvent::ToolDone {
            response_id: None,
            tool_call_id: "call_weather".to_string(),
            item_id: None,
            call_id: Some("call_weather".to_string()),
            name: Some("weather".to_string()),
            arguments: Some("{\"city\":\"Rome\"}".to_string()),
        }
    );
    assert_eq!(
        model_events[8],
        &compose_core::stream::ModelEvent::Asset {
            response_id: None,
            asset: json!({
                "kind": "image",
                "outputIndex": 0,
                "mimeType": "image/png",
                "base64": "aGk=",
                "inline": true
            }),
        }
    );
    assert_eq!(
        model_events[9],
        &compose_core::stream::ModelEvent::Status {
            response_id: None,
            status: Some("in_progress".to_string()),
            phase: Some("generating".to_string()),
            usage: None,
        }
    );
    assert_eq!(
        model_events[10],
        &compose_core::stream::ModelEvent::Done {
            response_id: None,
            model: None,
            finish_reason: None,
            usage: Some(json!({ "input_tokens": 10, "output_tokens": 20, "total_tokens": 30 })),
        }
    );

    let activity_events: Vec<&compose_core::stream::ActivityEvent> = final_result
        .events
        .iter()
        .filter_map(|event| match event {
            compose_core::stream::RunEvent::Activity(activity_event) => Some(activity_event),
            _ => None,
        })
        .collect();
    assert_eq!(activity_events.len(), 5);
    assert_eq!(activity_events[0].event_type, "activity.run");
    assert_eq!(activity_events[0].status.as_deref(), Some("running"));
    assert_eq!(activity_events[0].run_id.as_deref(), Some("run_1"));
    assert_eq!(activity_events[1].event_type, "activity.tool");
    assert_eq!(activity_events[1].status.as_deref(), Some("running"));
    assert_eq!(activity_events[2].event_type, "activity.tool");
    assert_eq!(activity_events[2].status.as_deref(), Some("completed"));
    assert_eq!(
        activity_events[2].payload.as_ref().and_then(|payload| payload.get("message")),
        Some(&json!("3 results"))
    );
    assert_eq!(activity_events[3].event_type, "activity.tool");
    assert_eq!(activity_events[3].status.as_deref(), Some("failed"));
    assert_eq!(activity_events[4].event_type, "activity.run");
    assert_eq!(activity_events[4].status.as_deref(), Some("completed"));
    assert_eq!(
        activity_events[4].payload.as_ref().and_then(|payload| payload.get("usage")),
        Some(&json!({ "input_tokens": 10, "output_tokens": 20, "total_tokens": 30 }))
    );
}

#[test]
fn agent_stream_model_error_is_core_owned() {
    let stream = [
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.start",
                "id": "model:call-1",
                "ts": 1,
                "model": "gpt-4.1-mini",
                "status": "running"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.text.delta",
                "id": "text:call-1",
                "ts": 2,
                "delta": "Partial"
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "model",
                "type": "model.error",
                "id": "model:call-1",
                "ts": 3,
                "status": "failed",
                "error": { "message": "provider refused" }
            }),
        ),
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.error",
                "id": "error:run_1",
                "ts": 4,
                "kind": "error",
                "status": "failed",
                "runId": "run_1",
                "rootId": "run_1",
                "spanId": "error:run_1",
                "payload": {
                    "message": "provider refused",
                    "agent": { "name": "Test Agent" }
                }
            }),
        ),
        "data: [DONE]\n\n".to_string(),
    ]
    .join("");

    let final_result = compose_core::stream::finalize_run(&stream, None)
        .expect("agent error stream finalization should succeed");

    assert_eq!(final_result.text, "Partial");
    assert_eq!(final_result.tool_calls.len(), 0);

    let model_events: Vec<&compose_core::stream::ModelEvent> = final_result
        .events
        .iter()
        .filter_map(|event| match event {
            compose_core::stream::RunEvent::Model(model_event) => Some(model_event),
            _ => None,
        })
        .collect();
    assert_eq!(
        model_events.last(),
        Some(&&compose_core::stream::ModelEvent::Error {
            response_id: None,
            message: "provider refused".to_string(),
        })
    );

    let activity_events: Vec<&compose_core::stream::ActivityEvent> = final_result
        .events
        .iter()
        .filter_map(|event| match event {
            compose_core::stream::RunEvent::Activity(activity_event) => Some(activity_event),
            _ => None,
        })
        .collect();
    assert_eq!(activity_events.len(), 1);
    assert_eq!(activity_events[0].event_type, "activity.error");
    assert_eq!(activity_events[0].id, "error:run_1");
    assert_eq!(
        activity_events[0]
            .payload
            .as_ref()
            .and_then(|payload| payload.get("message")),
        Some(&json!("provider refused"))
    );
}

#[test]
fn agent_stream_message_output_is_core_owned() {
    let stream = [
        sse_json(
            None,
            json!({
                "domain": "activity",
                "type": "activity.message",
                "id": "message:run_1",
                "ts": 1,
                "kind": "message",
                "status": "completed",
                "runId": "run_1",
                "rootId": "run_1",
                "payload": { "output": "Direct answer." }
            }),
        ),
        "data: [DONE]\n\n".to_string(),
    ]
    .join("");

    let final_result = compose_core::stream::finalize_run(&stream, None)
        .expect("agent message stream finalization should succeed");

    assert_eq!(final_result.text, "Direct answer.");
    assert_eq!(final_result.events.len(), 1);
}

#[test]
fn sse_parser_matches_core_frame_semantics() {
    let frames = compose_core::stream::parse(
        ": ignored comment\nid: frame-1\nretry: 2500\ndata: hello\ndata: world\n\nevent: receipt\ndata: {\"runId\":\"run_1\"}",
    );

    assert_eq!(frames.len(), 2);
    assert_eq!(frames[0].event.as_deref(), Some("message"));
    assert_eq!(frames[0].id.as_deref(), Some("frame-1"));
    assert_eq!(frames[0].retry, Some(2500));
    assert_eq!(frames[0].data, "hello\nworld");
    assert_eq!(frames[1].event.as_deref(), Some("receipt"));
    assert_eq!(frames[1].id, None);
    assert_eq!(frames[1].retry, None);
    assert_eq!(frames[1].data, "{\"runId\":\"run_1\"}");
}

#[test]
fn memory_scope_is_scope_not_mode() {
    let global = MemoryScope::global();
    assert_eq!(global.scope(), "global");
    assert_eq!(global.hai_id(), None);

    let local = MemoryScope::local("hai_123").expect("hai_id is present");
    assert_eq!(local.scope(), "local");
    assert_eq!(local.hai_id(), Some("hai_123"));
    assert!(MemoryScope::local("").is_err());
}

#[test]
fn generated_memory_wire_preserves_state_machine_fields() {
    let stored = compose_memory::wire::types::AgentMemoryRecordTurnResponseStored {
        transcript: true,
        working: true,
        vector: true,
        graph: false,
    };
    assert!(!stored.graph);

    let local = compose_memory::wire::types::AgentMemoryRememberRequestScope::Local;
    assert_eq!(local.to_string(), "local");
    assert!("workspace"
        .parse::<compose_memory::wire::types::AgentMemoryRememberRequestScope>()
        .is_err());
}

#[test]
fn generated_names_do_not_repeat_namespaces() {
    for operation in all_operations() {
        let doubled = format!("{}_{}", operation.tag, operation.tag);
        assert!(
            !operation.operation.contains(&doubled),
            "duplicate namespace leaked into operation id: {:?}",
            operation
        );
    }
}

#[test]
fn rust_internal_paths_are_one_word() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("sdk has workspace parent");
    assert_one_word_paths(root);
}

#[test]
fn crate_package_names_follow_compose_module_priority() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("sdk has workspace parent");
    for (module, package) in [
        ("core", "compose-market-core"),
        ("inference", "compose-inference"),
        ("x402", "compose-x402"),
        ("memory", "compose-memory"),
        ("manowar", "compose-manowar"),
        ("channels", "compose-channels"),
        ("tools", "compose-tools"),
        ("sdk", "compose-sdk"),
    ] {
        assert!(
            is_one_word(module),
            "local Rust module directory must be one word: {module}"
        );
        let manifest = fs::read_to_string(root.join(module).join("Cargo.toml"))
            .unwrap_or_else(|error| panic!("{module} Cargo.toml must be readable: {error}"));
        assert!(
            manifest
                .lines()
                .any(|line| line.trim() == format!("name = \"{package}\"")),
            "{module} crate package name must use compose-${{module}} priority, falling back to compose-market-${{module}} only for real registry collisions"
        );
    }
}

#[test]
fn crate_versions_use_restored_workspace_version() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("sdk has workspace parent");
    let expected_version = env!("CARGO_PKG_VERSION");
    let workspace = fs::read_to_string(root.join("Cargo.toml")).expect("workspace manifest exists");
    let workspace_package = workspace
        .split("[workspace.package]")
        .nth(1)
        .and_then(|section| section.split("\n[").next())
        .expect("workspace package section exists");
    assert!(
        workspace_package.lines().any(|line| {
            line.trim() == format!("version = \"{expected_version}\"")
        }),
        "Rust SDK workspace package version must be {expected_version}"
    );

    for module in [
        "core",
        "inference",
        "x402",
        "memory",
        "manowar",
        "channels",
        "tools",
        "sdk",
    ] {
        let manifest = fs::read_to_string(root.join(module).join("Cargo.toml"))
            .unwrap_or_else(|error| panic!("{module} Cargo.toml must be readable: {error}"));
        assert!(
            manifest
                .lines()
                .any(|line| line.trim() == "version.workspace = true"),
            "{module} crate package version must inherit the workspace version"
        );
    }
}

#[test]
fn generated_crates_bundle_local_openapi_specs_for_publish() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("sdk has workspace parent");
    for crate_name in ["inference", "x402", "memory", "manowar", "channels"] {
        let crate_root = root.join(crate_name);
        assert!(
            crate_root.join("spec.yaml").exists(),
            "{crate_name} must bundle spec.yaml for crates.io builds"
        );
        let build = fs::read_to_string(crate_root.join("build.rs")).expect("build.rs exists");
        assert!(
            build.contains("spec: \"spec.yaml\""),
            "{crate_name} build.rs must use its bundled spec.yaml"
        );
        assert!(
            !build.contains("../../shared/specs"),
            "{crate_name} build.rs must not depend on workspace-only shared specs"
        );
    }
}

fn all_operations() -> Vec<&'static compose_core::Operation> {
    inference::all()
        .iter()
        .chain(x402::all())
        .chain(memory::all())
        .chain(manowar::all())
        .chain(channels::all())
        .collect()
}

fn assert_one_word_paths(path: &Path) {
    let entries = fs::read_dir(path).expect("workspace path must be readable");
    for entry in entries {
        let entry = entry.expect("directory entry must be readable");
        let path = entry.path();
        let name = entry.file_name();
        let name = name.to_string_lossy();

        if name == "target" || name.starts_with('.') {
            continue;
        }

        if path.is_dir() {
            assert!(
                is_one_word(&name),
                "Rust internal directory is not one-word: {}",
                path.display()
            );
            assert_one_word_paths(&path);
            continue;
        }

        if path.extension().and_then(|extension| extension.to_str()) == Some("rs") {
            let stem = path
                .file_stem()
                .and_then(|stem| stem.to_str())
                .expect("Rust file has a stem");
            assert!(
                is_one_word(stem),
                "Rust internal file is not one-word: {}",
                path.display()
            );
        }
    }
}

fn is_one_word(value: &str) -> bool {
    value
        .chars()
        .all(|character| character.is_ascii_alphanumeric())
}

#[derive(Clone, Debug)]
struct RecordingTransport {
    seen: Rc<RefCell<Vec<HttpRequest>>>,
    responses: Vec<HttpResponse>,
}

impl compose_core::Transport for RecordingTransport {
    fn send(&mut self, request: HttpRequest) -> Result<HttpResponse, compose_core::SdkError> {
        self.seen.borrow_mut().push(request);
        if self.responses.is_empty() {
            return Err(compose_core::SdkError::Transport(
                "no mock response queued".to_string(),
            ));
        }
        Ok(self.responses.remove(0))
    }
}

fn encode_payment_required(value: serde_json::Value) -> String {
    let bytes = serde_json::to_vec(&value).expect("payment required serializes");
    base64_url(&bytes)
}

fn base64_url(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    let mut index = 0;
    while index < bytes.len() {
        let a = bytes[index];
        let b = bytes.get(index + 1).copied();
        let c = bytes.get(index + 2).copied();

        out.push(TABLE[(a >> 2) as usize] as char);
        out.push(TABLE[(((a & 0b0000_0011) << 4) | b.unwrap_or(0) >> 4) as usize] as char);
        if let Some(b) = b {
            out.push(TABLE[(((b & 0b0000_1111) << 2) | c.unwrap_or(0) >> 6) as usize] as char);
        }
        if let Some(c) = c {
            out.push(TABLE[(c & 0b0011_1111) as usize] as char);
        }

        index += 3;
    }
    out
}

fn sse_json(event: Option<&str>, value: serde_json::Value) -> String {
    let mut frame = String::new();
    if let Some(event) = event {
        frame.push_str("event: ");
        frame.push_str(event);
        frame.push('\n');
    }
    frame.push_str("data: ");
    frame.push_str(&serde_json::to_string(&value).expect("sse json serializes"));
    frame.push_str("\n\n");
    frame
}
