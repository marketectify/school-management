// A busy visitor must not use up the page limit of everyone else behind the host's proxy.
export default async ({ ok, app }) => {
  const open = address => fetch(app.url + '/api/public/site', { headers: { 'x-forwarded-for': address } }).then(answer => answer.status);
  const busy = []; for (let i = 0; i < 125; i++) busy.push(await open('203.0.113.9'));
  ok(busy[0] === 200 && busy.at(-1) === 429, 'one visitor has a limit'); ok(await open('203.0.113.10') === 200, 'another visitor is not affected');
};
