import { RegisterTeamsHandler } from "../index.ts";
import type { RequestWithBody } from "#middleware";
import type { ServerResponse } from "http";

export default class TeamsEngine {
  static async registerTeam(req: RequestWithBody, res: ServerResponse) {
    return RegisterTeamsHandler(req, res);
  }
}
