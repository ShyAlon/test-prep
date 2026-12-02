import config from './explanation-config.json';
import { getAuthClient } from './firebase.js';
import { createExplanationRequester } from './explanation-request.js';

let requester;
export async function requestExplanation(question) {
  requester ??= createExplanationRequester({
    auth: getAuthClient(), endpoint: import.meta.env.VITE_EXPLANATIONS_API_URL || config.apiUrl,
  });
  return requester(question);
}
