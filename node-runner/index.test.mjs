import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveWebhookSecret, readConfig } from './index.mjs';

test('runner derives the same webhook secret as the existing bot handler', () => {
  assert.equal(
    deriveWebhookSecret('test-api-key'),
    'EkurR5gK2anBXiqF1N4bL_ztpMrwS5nXpVJ__e_J3fU',
  );
});

test('runner refuses non-HTTPS processor URLs', () => {
  assert.throws(
    () =>
      readConfig({
        TELEGRAM_BOT_TOKEN: 'test-token',
        TELEGRAM_API_KEY: 'test-api-key',
        TELEGRAM_PROCESSOR_URL: 'http://example.test/handler',
      }),
    /clean HTTPS URL/,
  );
});