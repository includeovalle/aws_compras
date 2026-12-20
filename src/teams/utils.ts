import { DBWrite } from "#db";
import { teams } from "#db/schema";
import type { RegisterTeamInput } from "./types.ts";

export class TeamsRepository {
  static async registerTeam({
    ownerId,
    name,
  }: RegisterTeamInput): Promise<{ id: string }> {
    const [team] = await DBWrite.insert(teams)
      .values({
        nombre: name,
        propietario: ownerId,
      })
      .returning({ id: teams.id });

    return { id: team.id };
  }
}
