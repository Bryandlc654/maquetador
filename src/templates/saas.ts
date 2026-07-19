import { PageElement, ElementType } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";
import { generateId } from "../data";

export function getSaaSTemplate(): PageElement[] {
  return [
    {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#ffffff",
        paddingTop: "80px",
        paddingBottom: "80px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Lanza tu Startup con Velocidad Extrema" },
          style: getDefaultStyle({
            fontSize: "48px",
            fontWeight: "900",
            textColor: "#0f172a",
            textAlign: "center",
            lineHeight: "1.1",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.PARAGRAPH,
          content: {
            text: "La velocidad de carga de tu landing page decide el 80% de tus ventas. Con Velocita, logras conversiones récord sin pesados plugins de maquetación.",
          },
          style: getDefaultStyle({
            fontSize: "20px",
            textColor: "#64748b",
            textAlign: "center",
            maxWidth: "640px",
            lineHeight: "1.7",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: { label: "Comenzar Prueba Gratis", linkUrl: "#start" },
          style: getDefaultStyle({
            backgroundColor: "#4f46e5",
            textColor: "#ffffff",
            fontSize: "18px",
            fontWeight: "700",
            paddingTop: "16px",
            paddingBottom: "16px",
            paddingLeft: "32px",
            paddingRight: "32px",
            borderRadius: "12px",
            marginTop: "24px",
          }),
        },
      ],
    },
    {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#f8fafc",
        paddingTop: "64px",
        paddingBottom: "64px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "¿Por qué Velocita?" },
          style: getDefaultStyle({
            fontSize: "36px",
            fontWeight: "800",
            textColor: "#0f172a",
            textAlign: "center",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.SECTION,
          content: {},
          style: getDefaultStyle({
            backgroundColor: "transparent",
            maxWidth: "1000px",
            gap: "24px",
          }),
          children: [
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Lighthouse Score",
                statValue: "100",
                statSuffix: "/100",
              },
              style: getDefaultStyle({
                backgroundColor: "#ffffff",
                textColor: "#4f46e5",
                borderRadius: "16px",
              }),
            },
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Peso Total",
                statValue: "0",
                statSuffix: " KB JS",
              },
              style: getDefaultStyle({
                backgroundColor: "#ffffff",
                textColor: "#059669",
                borderRadius: "16px",
              }),
            },
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Tiempo de Carga",
                statValue: "0.3",
                statSuffix: "s",
              },
              style: getDefaultStyle({
                backgroundColor: "#ffffff",
                textColor: "#f59e0b",
                borderRadius: "16px",
              }),
            },
          ],
        },
      ],
    },
    {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#0f172a",
        paddingTop: "64px",
        paddingBottom: "64px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Empieza a crear en 60 segundos" },
          style: getDefaultStyle({
            fontSize: "36px",
            fontWeight: "800",
            textColor: "#ffffff",
            textAlign: "center",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.PARAGRAPH,
          content: {
            text: "Sin configuración complicada. Instala el plugin, activa y diseña.",
          },
          style: getDefaultStyle({
            fontSize: "18px",
            textColor: "#94a3b8",
            textAlign: "center",
            maxWidth: "500px",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: {
            label: "Descargar Plugin Gratis",
            linkUrl: "#download",
          },
          style: getDefaultStyle({
            backgroundColor: "#10b981",
            textColor: "#022c22",
            fontSize: "18px",
            fontWeight: "700",
            paddingTop: "16px",
            paddingBottom: "16px",
            paddingLeft: "32px",
            paddingRight: "32px",
            borderRadius: "12px",
            marginTop: "24px",
          }),
        },
      ],
    },
  ];
}
