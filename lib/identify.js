function isConfigured() {
  return Boolean(process.env.MISTRAL_API_KEY || process.env.OPENAI_API_KEY);
}

const DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

function validateImage(imageDataUrl) {
  const match = DATA_URL_RE.exec(String(imageDataUrl || ''));
  if (!match) {
    throw new Error('image must be a base64 data URL (jpeg/png/webp)');
  }
  const bytes = Buffer.from(match[2], 'base64').length;
  if (bytes > 6 * 1024 * 1024) {
    throw new Error('image too large (max 6 MB)');
  }
  return match[0];
}

function cleanName(text) {
  return String(text || '')
    .replace(/["'`]/g, '')
    .split('\n')[0]
    .trim()
    .slice(0, 120);
}

async function identifyWithMistral(imageDataUrl) {
  const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.MISTRAL_VISION_MODEL || 'pixtral-12b-24091063',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Identify the product in this photo. Reply with ONLY a short product search query (product name plus one key descriptor like brand or size). No explanation, no quotes, max 8 words.'
            },
            { type: 'image_url', image_url: imageDataUrl }
          ]
        }
      ],
      max_tokens: 60,
      temperature: 0.2
    })
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mistral vision failed: ${res.status} ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const name = cleanName(
    data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
  );
  if (!name) throw new Error('Mistral returned an empty product name');
  return { query: name, provider: 'mistral' };
}

async function identifyWithOpenAI(imageDataUrl) {
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Identify the product in this photo. Reply with ONLY a short product search query (product name plus one key descriptor like brand or size). No explanation, no quotes, max 8 words.'
            },
            { type: 'image_url', image_url: { url: imageDataUrl } }
          ]
        }
      ],
      max_tokens: 60,
      temperature: 0.2
    })
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI vision failed: ${res.status} ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const name = cleanName(
    data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
  );
  if (!name) throw new Error('OpenAI returned an empty product name');
  return { query: name, provider: 'openai' };
}

async function identify(imageDataUrl) {
  const image = validateImage(imageDataUrl);
  if (process.env.MISTRAL_API_KEY) {
    return identifyWithMistral(image);
  }
  if (process.env.OPENAI_API_KEY) {
    return identifyWithOpenAI(image);
  }
  throw new Error('No vision provider configured. Set MISTRAL_API_KEY or OPENAI_API_KEY.');
}

module.exports = { isConfigured, identify };
