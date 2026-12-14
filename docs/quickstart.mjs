import { once } from 'node:events';
import { createServer } from 'node:http';
import { createTallyClient } from './sdk.ts';

let body = '';
const receiver = createServer(async (request, response) => {
  for await (const chunk of request) body += chunk;
  response.writeHead(204).end();
});
receiver.listen(0, '127.0.0.1');
await once(receiver, 'listening');

const tally = createTallyClient({
  endpoint: `http://127.0.0.1:${receiver.address().port}/api/v1/events`,
  ingestionId: crypto.randomUUID(),
  environment: 'local',
  allowedMetadata: { tools: ['lookup'], errorCodes: [], workflowNames: [] },
});

try {
  const lookup = tally.wrapTool({
    name: 'lookup',
    execute: input => `result-for-${input}`,
  }, { source: 'manual' });
  const sample = 'fictional-parcel-73';
  lookup.execute(sample);
  await tally.flush();

  if (body.includes(sample)) throw Error('Sample leaked into telemetry');
  if (!body) throw Error('No batch received');
  const { events } = JSON.parse(body);
  const [start, finish] = events;
  if (events.length !== 2 || start.kind !== 'tool_started' ||
      finish.kind !== 'tool_finished' || finish.outcome !== 'success' ||
      !start.invocationId || start.invocationId !== finish.invocationId) {
    throw Error('Expected a matching start and successful finish');
  }
  console.log(start.kind, finish.kind, finish.outcome);
} finally {
  tally.disable();
  receiver.close();
}
