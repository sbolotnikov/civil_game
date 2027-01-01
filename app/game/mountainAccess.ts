import rules from "../../public/rules/mountains.json";
export const mountainEngineer = (id: string) => rules.engineers.includes(id);
export const climbCost = rules.entryCost;
