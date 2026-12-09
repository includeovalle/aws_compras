type LogInput = {
  message: string;
  variables?: Record<string, any>;
  error?: unknown;
};

const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  underscore: "\x1b[4m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
};

export default class Logger {
  private static instance: Logger;

  private constructor() {}

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  log({ message, variables, error }: LogInput): void {
    const logParts = [
      `${colors.cyan}[${new Date().toISOString()}]${colors.reset}`,
      `${colors.white}Message:${colors.reset} ${message}`,
    ];

    if (variables) {
      logParts.push(
        `${colors.yellow}Variables:${colors.reset} ${JSON.stringify(variables, null, 2)}`,
      );
    }

    if (error) {
      logParts.push(
        `${colors.red}📛 Error:${colors.reset} ${this.formatError(error)}`,
      );
    }

    console.log(logParts.join("\n"));
  }

  logSuccess({ message, variables }: Omit<LogInput, "error">): void {
    const logParts = [
      `${colors.green}================================================${colors.reset}`,
      `${colors.green}[${new Date().toISOString()}]${colors.reset}`,
      `${colors.green}✅ Success:${colors.reset} ${message}`,
      `${colors.green}================================================${colors.reset}`,
    ];

    if (variables) {
      logParts.push(
        `${colors.yellow}Variables:${colors.reset} ${JSON.stringify(variables, null, 2)}`,
      );
    }

    console.log(logParts.join("\n"));
  }

  loginSuccess({ message, variables }: Omit<LogInput, "error">): void {
    const logParts = [
      `${colors.magenta}[${new Date().toISOString()}]${colors.reset}`,
      `${colors.magenta}🎊 Login:${colors.reset} ${message}`,
    ];

    if (variables) {
      logParts.push(
        `${colors.yellow}Variables:${colors.reset} ${JSON.stringify(variables, null, 2)}`,
      );
    }

    console.log(logParts.join("\n"));
  }

  logInfo({ message, variables }: Omit<LogInput, "error">): void {
    const logParts = [
      `${colors.blue}[${new Date().toISOString()}]${colors.reset}`,
      `${colors.blue}⚠ Info:${colors.reset} ${message}`,
    ];

    if (variables) {
      logParts.push(
        `${colors.yellow}Variables:${colors.reset} ${JSON.stringify(variables, null, 2)}`,
      );
    }

    console.log(logParts.join("\n"));
  }

  test({ message, variables }: Omit<LogInput, "error">): void {
    const logParts = [
      `${colors.cyan}[${new Date().toISOString()}]${colors.reset}`,
      `${colors.cyan}🕵️ Test:${colors.reset} ${message}`,
    ];

    if (variables) {
      logParts.push(
        `${colors.yellow}Variables:${colors.reset} ${JSON.stringify(variables, null, 2)}`,
      );
    }

    console.log(logParts.join("\n"));
  }

  showAll(myObject: unknown): void {
    console.log(`${colors.yellow}🔎 Logger tree:${colors.reset}`);
    console.dir(myObject, {
      depth: null,
    });
  }

  private formatError(error: unknown): string {
    if (error instanceof Error) {
      return `${error.name}: ${error.message}\n${error.stack}`;
    }

    return String(error);
  }
}
