export const SAMPLE_FIXTURES = Object.freeze({
  github: {
    event: 'push',
    headers: {
      'content-type': 'application/json',
      'x-github-event': 'push',
      'x-github-delivery': '9a8b7c6d-1234-4abc-8def-112233445566',
      'user-agent': 'GitHub-Hookshot/hookforge',
    },
    body: {
      ref: 'refs/heads/main',
      repository: {
        id: 77421,
        full_name: 'Rayan-dot-sudo/hookforge',
        private: false,
      },
      pusher: { name: 'Rayan-dot-sudo', email: 'pzryan728@gmail.com' },
      commits: [
        {
          id: 'a1b2c3d4e5',
          message: 'feat(verify): add signature verification engine',
          added: ['src/verify/index.js'],
        },
      ],
    },
  },

  stripe: {
    event: 'payment_intent.succeeded',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'Stripe/1.0 (+https://stripe.com/docs/webhooks)',
    },
    body: {
      id: 'evt_3QHookForge001',
      object: 'event',
      type: 'payment_intent.succeeded',
      api_version: '2026-06-01',
      data: {
        object: {
          id: 'pi_3QHookForge001',
          amount: 4900,
          currency: 'usd',
          status: 'succeeded',
        },
      },
    },
  },

  whatsapp: {
    event: 'messages',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'facebookexternalua',
    },
    body: {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: '10492039481',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                messages: [
                  {
                    id: 'wamid.HBgM923001234567',
                    from: '923001234567',
                    type: 'text',
                    text: { body: 'Assalam o Alaikum, I need a custom POS system.' },
                  },
                ],
              },
            },
          ],
        },
      ],
    },
  },

  slack: {
    event: 'app_mention',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'Slackbot 1.0 (+https://api.slack.com/robots)',
    },
    body: {
      type: 'event_callback',
      team_id: 'T01DEVZK',
      event: {
        type: 'app_mention',
        user: 'U01RAYAN',
        text: '<@U0BOT> status check',
        channel: 'C01ALERTS',
      },
    },
  },
});

export function getSampleFixture(provider = 'github') {
  const key = String(provider).toLowerCase();
  const fixture = SAMPLE_FIXTURES[key];
  if (!fixture) {
    throw new Error(
      `Unknown fixture provider "${provider}". Available: ${Object.keys(SAMPLE_FIXTURES).join(', ')}`,
    );
  }
  return {
    provider: key,
    event: fixture.event,
    headers: { ...fixture.headers },
    rawBody: JSON.stringify(fixture.body),
    body: structuredClone(fixture.body),
  };
}
