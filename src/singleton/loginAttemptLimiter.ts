import LoginAttemptLimiter from "../auth/login/attempLimiter/index.ts";

const AttemptLimter = LoginAttemptLimiter.getInstance();
export default AttemptLimter;
