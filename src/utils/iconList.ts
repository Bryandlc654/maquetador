import { ArrowRight, Check, Heart, Mail, MapPin, Shield, Star, Zap } from "lucide-react";
import type { ComponentType, CSSProperties } from "react";

/**
 * Etapa 2D: set cerrado de iconos de Icon List. Los nombres coinciden con el
 * mapa SVG del renderer PHP (`velocita_builder_icon_list_svg`).
 */
export interface IconListChoice {
  value: string;
  label: string;
  Icon: ComponentType<{ className?: string; style?: CSSProperties }>;
}

export const ICON_LIST_CHOICES: IconListChoice[] = [
  { value: "check", label: "Check", Icon: Check },
  { value: "arrow-right", label: "Flecha", Icon: ArrowRight },
  { value: "star", label: "Estrella", Icon: Star },
  { value: "shield", label: "Escudo", Icon: Shield },
  { value: "zap", label: "Rayo", Icon: Zap },
  { value: "heart", label: "Corazón", Icon: Heart },
  { value: "map-pin", label: "Ubicación", Icon: MapPin },
  { value: "mail", label: "Email", Icon: Mail },
];

export const ICON_LIST_MAP: Record<string, ComponentType<{ className?: string; style?: CSSProperties }>> = Object.fromEntries(
  ICON_LIST_CHOICES.map((choice) => [choice.value, choice.Icon]),
);

export const DEFAULT_ICON_LIST_ICON = "check";
