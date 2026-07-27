use compose_market_core::stream::{finalize_responses, ToolCall};
use serde_json::{json, Value};

fn sse(value: Value) -> String {
    format!("data: {value}\n\n")
}

#[test]
fn preserves_parallel_responses_item_and_call_ids() {
    let output = json!([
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
    let input = [
        sse(json!({ "type": "response.created", "response": { "id": "resp_1", "model": "gpt-4.1", "output": [] } })),
        sse(json!({ "type": "response.output_item.added", "response_id": "resp_1", "output_index": 0, "item": { "id": "fc_weather", "type": "function_call", "status": "in_progress", "call_id": "call_weather", "name": "weather", "arguments": "" } })),
        sse(json!({ "type": "response.output_item.added", "response_id": "resp_1", "output_index": 1, "item": { "id": "fc_time", "type": "function_call", "status": "in_progress", "call_id": "call_time", "name": "time", "arguments": "" } })),
        sse(json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_1", "item_id": "fc_weather", "output_index": 0, "delta": "{\"city\":" })),
        sse(json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_1", "item_id": "fc_time", "output_index": 1, "delta": "{\"city\":" })),
        sse(json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_1", "item_id": "fc_weather", "output_index": 0, "delta": "\"Rome\"}" })),
        sse(json!({ "type": "response.function_call_arguments.delta", "response_id": "resp_1", "item_id": "fc_time", "output_index": 1, "delta": "\"Tokyo\"}" })),
        sse(json!({ "type": "response.function_call_arguments.done", "response_id": "resp_1", "item_id": "fc_weather", "output_index": 0, "name": "weather", "arguments": "{\"city\":\"Rome\"}" })),
        sse(json!({ "type": "response.function_call_arguments.done", "response_id": "resp_1", "item_id": "fc_time", "output_index": 1, "name": "time", "arguments": "{\"city\":\"Tokyo\"}" })),
        sse(json!({ "type": "response.completed", "response": { "id": "resp_1", "object": "response", "created_at": 1, "status": "completed", "model": "gpt-4.1", "output": output } })),
    ].join("");

    let result = finalize_responses(&input, "gpt-4.1", None).expect("stream should parse");
    assert_eq!(result.response["output"], output);
    assert_eq!(
        result.tool_calls,
        [
            ToolCall {
                id: "call_time".to_string(),
                item_id: Some("fc_time".to_string()),
                call_id: Some("call_time".to_string()),
                name: "time".to_string(),
                arguments: "{\"city\":\"Tokyo\"}".to_string(),
            },
            ToolCall {
                id: "call_weather".to_string(),
                item_id: Some("fc_weather".to_string()),
                call_id: Some("call_weather".to_string()),
                name: "weather".to_string(),
                arguments: "{\"city\":\"Rome\"}".to_string(),
            },
        ]
    );
}
