# Stream explorer

Start with a constellation of topic matches, linked to the ranked table, word inspector and UTC replay. Switch to the stream for ten-second evolution. Stable cluster positions let people follow one topic when the selected period changes. The table supplies exact counts and keyboard controls. The atlas uses colored light against navy with reduced motion support.

The layout uses the compact comparison controls of Splitline. The [brief's reference](https://github.com/glaforge/bluesky-topic-analysis) inspired the linked topic views. This implementation uses a transparent, fixed vocabulary and counts, with no generated labels.

```mermaid
flowchart LR
  J[Public Jetstream socket] --> F[Filter, deduplicate, classify]
  F --> B[Ten-second aggregates]
  B --> |capture.mjs| A[Saved replay]
  A --> V[Validate recording]
  V --> W[Adjacent windows]
  B --> |live.mjs| W
  W --> S[Conversation atlas or stream]
  W --> R[Ranking and details]
  W --> E[CSV export]
```

## Dashboard interaction

The selected topic sets the cue color on both its rank and the word bars. Sorting animates each existing row from its old position. Only an explicit sort starts the motion, so replay and live updates keep their timing. The two view modes share a moving pill.

Fixed cluster centers protect orientation across time. One light represents one dictionary match in a topic up to 600, and each line represents a shared count. A post can light multiple clusters. Cluster location carries no semantic or geographic distance. See [definitions](DATA.md#atlas).

## Studio pass

On a new topic, open the selected constellation into a spiral and let the three point layers settle back to their measured radii. Keep the same cluster centers, point count and labels. Make the selected ranking legible at rest. Check Games and the stream view. Use existing native controls, local assets and the same action from touch and keyboard. Keep the target readable if an effect is cancelled. Reduced motion shows the final state directly.
