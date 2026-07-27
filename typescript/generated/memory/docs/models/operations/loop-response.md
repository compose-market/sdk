# LoopResponse

Agent memory loop response.


## Supported Types

### `models.AgentMemoryContextResponse`

```typescript
const value: models.AgentMemoryContextResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  contextId: "<id>",
  prompt: "<value>",
  items: [
    {
      layer: "<value>",
      text: "<value>",
    },
  ],
  totals: {},
  contextUsage: {
    characters: 731084,
    rawCharacters: 726499,
    savedCharactersVsRaw: 928848,
    items: 38200,
  },
  omitted: {
    "key": 735406,
    "key1": 220338,
    "key2": 315004,
  },
};
```

### `models.AgentMemoryRecordTurnResponse`

```typescript
const value: models.AgentMemoryRecordTurnResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  success: true,
  sessionId: "<id>",
  threadId: "<id>",
  turnId: "<id>",
  stored: {
    transcript: false,
    working: true,
    vector: true,
    graph: true,
  },
};
```

### `models.AgentMemoryRememberResponse`

```typescript
const value: models.AgentMemoryRememberResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  success: true,
  graphSaved: false,
  vectorSaved: true,
};
```

