import Anthropic, { APIError } from "@anthropic-ai/sdk";
import StatusCodes from "http-status-codes";
import { config } from "../../config/config";
import { createThrowError, handleErrorsAxios, logErrorLocation } from "../../library/utils";
import { AI_SUMMARY_FAILED, SERVER_ERROR } from "../../shared/errorMessages";
import { MAX_ERROR_STATUS_CODE, MIN_ERROR_STATUS_CODE } from "../../shared/constants";
import { IThrownError } from "../../shared/interfaces";
import {
  SUMMARY_MAX_LENGTH,
  SUMMARY_MAX_TOKENS,
  SUMMARY_MODEL,
  SUMMARY_SYSTEM_PROMPT,
} from "../../db_schema/Incident/IncidentConstants";

const { BAD_GATEWAY } = StatusCodes;

function createAnthropicClient(): Anthropic {
  return new Anthropic({ apiKey: `${config.ai.anthropicApiKey}` });
}

export async function requestIncidentSummary(prompt: string): Promise<string> {
  try {
    const response = await createAnthropicClient().messages.create({
      model: SUMMARY_MODEL,
      max_tokens: SUMMARY_MAX_TOKENS,
      system: SUMMARY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
    });
    const summary = response?.content
      ?.map((block) => (block?.type === "text" ? block.text : ""))
      .join(" ")
      .trim();
    if (!summary) {
      createThrowError(BAD_GATEWAY, SERVER_ERROR, AI_SUMMARY_FAILED, {});
    }
    return summary.slice(0, SUMMARY_MAX_LENGTH);
  } catch (error) {
    logErrorLocation(
      "summarizeIncident.ts",
      "requestIncidentSummary",
      error,
      "Error occurred while requesting an incident summary",
      "",
      { promptLength: prompt?.length },
    );
    const apiStatus = error instanceof APIError ? Number(error?.status) : NaN;
    const isHttpStatus = apiStatus >= MIN_ERROR_STATUS_CODE && apiStatus <= MAX_ERROR_STATUS_CODE;
    if (isHttpStatus) {
      return createThrowError(apiStatus, SERVER_ERROR, AI_SUMMARY_FAILED, {
        reason: (error as IThrownError)?.message,
      });
    }
    return handleErrorsAxios(error, {});
  }
}
