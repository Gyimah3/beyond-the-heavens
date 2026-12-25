import { en } from "@bth/ui/en";

export function greeting(hour: number, church: string): string {
  const { evening, morning, afternoon } = en.greetings;
  const words = hour < 5 || hour >= 17 ? evening : hour < 12 ? morning : afternoon;
  const name = church.trim();
  return name === "" ? words : `${words}, ${name}`;
}
