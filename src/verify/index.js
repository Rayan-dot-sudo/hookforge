import { verifyGitHub, signGitHub } from './github.js';
import { verifyStripe, signStripe } from './stripe.js';
import { verifyWhatsApp, signWhatsApp } from './whatsapp.js';
import { verifyShopify, signShopify } from './shopify.js';
import { verifySlack, signSlack } from './slack.js';
import { verifyTwilio, signTwilio } from './twilio.js';
import { verifyCustomHmac, signCustomHmac } from './custom.js';

export const VERIFIERS = Object.freeze({
  github: { verify: verifyGitHub, sign: signGitHub },
  stripe: { verify: verifyStripe, sign: signStripe },
  whatsapp: { verify: verifyWhatsApp, sign: signWhatsApp },
  meta: { verify: verifyWhatsApp, sign: signWhatsApp },
  shopify: { verify: verifyShopify, sign: signShopify },
  slack: { verify: verifySlack, sign: signSlack },
  twilio: { verify: verifyTwilio, sign: signTwilio },
  custom: { verify: verifyCustomHmac, sign: signCustomHmac },
});

export function detectProvider(headers = {}, rawBody = '') {
  const lower = {};
  for (const [k, v] of Object.entries(headers)) lower[k.toLowerCase()] = String(v ?? '');

  if (lower['stripe-signature']) return 'stripe';
  if (lower['x-shopify-hmac-sha256'] || lower['x-shopify-topic']) return 'shopify';
  if (lower['x-slack-signature'] || lower['x-slack-request-timestamp']) return 'slack';
  if (lower['x-twilio-signature']) return 'twilio';
  if (lower['x-github-event'] || lower['x-github-delivery']) return 'github';

  if (lower['x-hub-signature-256']) {
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
    if (bodyStr.includes('"whatsapp_business_account"') || lower['user-agent']?.includes('facebook')) {
      return 'whatsapp';
    }
    return 'github';
  }

  return 'unknown';
}

export function verifyWebhook(provider, input) {
  const key = (provider && provider !== 'auto'
    ? provider
    : detectProvider(input.headers, input.rawBody)
  ).toLowerCase();

  const entry = VERIFIERS[key];
  if (!entry) {
    return {
      valid: false,
      provider: key,
      reason: `Unsupported or undetected webhook provider: ${key}`,
    };
  }
  return entry.verify(input);
}

export function signWebhook(provider, input) {
  const key = String(provider ?? '').toLowerCase();
  const entry = VERIFIERS[key];
  if (!entry) {
    throw new Error(`Unsupported webhook provider for signing: ${provider}`);
  }
  return entry.sign(input);
}
