import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";

export async function complete(system: string, user: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.startsWith("your-")) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  const model = new ChatOpenAI({
    apiKey,
    model: process.env.OPENAI_MODEL || "gpt-4.1",
    temperature: 0,
    maxTokens: 700,
  });
  const response = await model.invoke([new SystemMessage(system), new HumanMessage(user)]);
  if (typeof response.content === "string") return response.content;
  return response.content
    .map((part) => (typeof part === "object" && part && "text" in part ? String(part.text) : ""))
    .join("");
}
