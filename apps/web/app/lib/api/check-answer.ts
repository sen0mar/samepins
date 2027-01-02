/** Gives back the answer as its contract describes it, and fails if it doesn't match. */
export type AnswerCheck = (method: string, path: string, answer: unknown) => Promise<unknown>;

const byContract: AnswerCheck = async (method, path, answer) => {
  const { allContracts } = await import('@samepins/shared');
  const contract = allContracts.find((one) => one.method === method && one.path === path);

  return contract?.response.parse(answer);
};

/** Dev and tests only: a production build leaves it out, and with it every contract and Zod. */
export const checkAnswer =
  import.meta.env.DEV || import.meta.env.MODE === 'test' ? byContract : undefined;
