# Current implementation

A community editor needs to tell a sustained rise from a burst of replies. Show the last window of activity, the preceding window and what co-occurs. The analysis covers ten predefined English topics. See the [data flow](DESIGN.md) and [measurement limits](DATA.md).

1. web/stream.mjs filters Jetstream post creations, classifies using an explicit dictionary and aggregates into UTC ten-second bins. Keep thread starts separate from replies. Discard raw records immediately. Bound the replay horizon and duplicate set.
2. capture.mjs shares that logic to collect a real 30-minute archive. Save aggregate counts only. web/live.mjs manages connecting, catching up, interruption, resume and manual stop.
3. web/analysis.mjs produces series, a topic ranking, matched terms and pair weights. Compare equal complete intervals only. Mark gaps and partial coverage.
4. web/index.html, style.css, charts.mjs and app.mjs present a chart, connection diagram, topic inspector and linked timeline. Make the underlying numbers exportable.
5. Run node --test on recorded counts, event handling, deduplication, retention, window edges, reconnects, graph and export. Check the public socket separately. Verify the actual browser where permitted.

6. Link the constellation and strongest pair to the same aggregate used in the ranking. Verify keyboard navigation, replay and gap handling.

## Studio pass

On a new topic, open the selected constellation into a spiral and let the three point layers settle back to their measured radii. Keep the same cluster centers, point count and labels. Make the selected ranking legible at rest. Check Games and the stream view.
