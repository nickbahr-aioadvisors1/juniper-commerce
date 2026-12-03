import { NextRequest, NextResponse } from 'next/server';
import { detectProvider, getProviderInfo } from '@/lib/ai/llm-provider';
import { ONX_TOOLS, TOOL_TO_ENDPOINT, SYSTEM_PROMPT } from '@/lib/ai/tool-definitions';
import { getChannel, SHOPPERS } from '@/lib/omni/channels';

// When the chat runs inside the omnichannel demo, the assistant plays the
// shopper's agent in the chosen channel (ChatGPT, Gemini, Perplexity...).
function channelPrompt(channelId?: string, shopperId?: string): string {
  if (!channelId) return SYSTEM_PROMPT;
  const channel = getChannel(channelId);
  const shopper = SHOPPERS.find(s => s.id === shopperId);
  return `${SYSTEM_PROMPT}

ROLE FOR THIS CONVERSATION:
You are the shopping assistant inside ${channel.surface}, buying from Juniper on the shopper's behalf. Juniper is the merchant of record; you reach it through its front door (${channel.frontDoor}).
${shopper ? `The shopper is ${shopper.firstName} ${shopper.lastName} (${shopper.email}), ${shopper.address1}, ${shopper.city}, ${shopper.stateOrProvince} ${shopper.zipCodeOrPostalCode}, US.` : ''}
How to help:
1. Find the product and SKU (get_products, get_product_variants).
2. Call get_fulfillment_options with channel "${channel.id}" and the shopper's zip. Offer every available option in one short list: method, where it comes from, promise, fee. Mention briefly why an option is unavailable if it matters to the shopper.
3. When the shopper picks one, call place_order with channel "${channel.id}", the shopper's details and address, and that method. Then confirm the order number and promise in one or two sentences.
Keep replies short and friendly, like a chat on a phone. Don't show SKUs or location IDs unless asked.`;
}

async function executeToolCall(toolName: string, input: Record<string, unknown>, baseUrl: string): Promise<unknown> {
  const endpoint = TOOL_TO_ENDPOINT[toolName];
  if (!endpoint) return { error: `Unknown tool: ${toolName}` };

  const url = new URL(endpoint.path, baseUrl);

  try {
    if (endpoint.method === 'GET') {
      for (const [k, v] of Object.entries(input)) {
        if (v !== undefined && v !== null) {
          if (Array.isArray(v)) {
            url.searchParams.set(k, v.join(','));
          } else {
            url.searchParams.set(k, String(v));
          }
        }
      }
      const res = await fetch(url.toString());
      return res.json();
    } else {
      const res = await fetch(url.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return res.json();
    }
  } catch (err) {
    return { error: `Tool execution failed: ${String(err)}` };
  }
}

export async function GET() {
  const info = getProviderInfo();
  return NextResponse.json({ provider: info });
}

export async function POST(req: NextRequest) {
  let provider;
  try {
    provider = detectProvider();
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }

  const { messages, channel, shopper } = await req.json();
  const port = process.env.PORT || '3000';
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const result = await provider.chat(
      messages,
      ONX_TOOLS,
      channelPrompt(channel, shopper),
      (toolName, input) => executeToolCall(toolName, input, baseUrl),
    );

    return NextResponse.json({
      reply: result.reply,
      toolCalls: result.toolCalls,
      provider: { name: provider.name, model: provider.model },
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
