import { Layers } from "lucide-react";
import { modelFamily } from "./catalog";
import gptIcon from "../assets/gpt-icon.png.asset.json";
import claudeLogo from "../assets/claude-greeting-logo.svg";

export function ModelLogo({ id }: { id: string }) {
  const family = modelFamily(id);
  return <span className="client-models-symbol">{family === "gpt" ? <img src={gptIcon.url} alt="" className="is-gpt" /> : family === "claude" ? <img src={claudeLogo} alt="" /> : <Layers />}</span>;
}
