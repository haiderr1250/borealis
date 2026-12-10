import crypto from 'node:crypto';
import { sql } from './db.js';
import { money } from './util.js';

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export async function createStripeCheckout(orderId, base) {
  const order = sql.get('SELECT * FROM orders WHERE id = ?', orderId);
  const items = sql.all('SELECT * FROM order_items WHERE order_id = ?', orderId);
  if (!order || !items.length) throw new Error('order missing');

  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', `${base}/order/${orderId}?paid=1`);
  params.set('cancel_url', `${base}/cart`);
  params.set('client_reference_id', String(orderId));
  params.set('metadata[order_id]', String(orderId));
  items.forEach((item, index) => {
    params.set(`line_items[${index}][quantity]`, '1');
    params.set(`line_items[${index}][price_data][currency]`, 'gbp');
    params.set(`line_items[${index}][price_data][unit_amount]`, String(item.price_cents));
    params.set(`line_items[${index}][price_data][product_data][name]`, `${item.product_name} - ${item.plan_label}`);
  });

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `stripe ${res.status}`);
  sql.run('UPDATE orders SET payment = ?, ref = ? WHERE id = ?', 'stripe', data.id, orderId);
  return data.url;
}

export async function verifyStripeReturn(orderId) {
  const order = sql.get('SELECT * FROM orders WHERE id = ?', orderId);
  if (!order || order.payment !== 'stripe' || !order.ref) return false;
  if (order.status !== 'pending') return order.status === 'paid' || order.status === 'delivered';
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(order.ref)}`, {
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
  });
  if (!res.ok) return false;
  const data = await res.json();
  return data.payment_status === 'paid' && String(data.metadata?.order_id || '') === String(orderId);
}

export function verifyStripeSignature(rawBody, header) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || '';
  if (!secret) return false;
  const parts = String(header || '').split(',').reduce((acc, part) => {
    const [key, value] = part.split('=');
    if (key && value) {
      if (!acc[key]) acc[key] = [];
      acc[key].push(value);
    }
    return acc;
  }, {});
  const timestamp = Number(parts.t?.[0] || 0);
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${parts.t[0]}.${rawBody.toString('utf8')}`)
    .digest('hex');
  const signatures = parts.v1 || [];
  return signatures.some((signature) => {
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

export async function notifyOrder(orderId, event = 'new') {
  const url = process.env.ORDER_WEBHOOK_URL;
  if (!url) return;
  const order = sql.get('SELECT * FROM orders WHERE id = ?', orderId);
  const items = sql.all('SELECT * FROM order_items WHERE order_id = ?', orderId);
  const buyer = sql.get('SELECT * FROM users WHERE id = ?', order.buyer_id);
  const title = event === 'paid' ? 'Order paid' : 'New order';
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        embeds: [
          {
            title: `${title} · BR-${order.id}`,
            color: event === 'paid' ? 0x34d399 : 0x8b5cf6,
            description: items
              .map((item) => `› **${item.product_name}** — ${item.plan_label} · ${money(item.price_cents)}`)
              .join('\n'),
            fields: [
              { name: 'Buyer', value: `<@${buyer.discord_id}>` || buyer.username, inline: true },
              { name: 'Total', value: money(order.total_cents), inline: true },
              { name: 'Via', value: order.payment, inline: true },
            ],
            footer: { text: 'Borealis market' },
            timestamp: new Date().toISOString(),
          },
        ],
        allowed_mentions: { parse: [] },
      }),
    });
  } catch {
    // webhook failures never block an order
  }
}
