import { PageElement, ElementType } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";
import { generateId } from "../data";

export function getAgencyTemplate(): PageElement[] {
  return [
    {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#0f172a",
        paddingTop: "96px",
        paddingBottom: "96px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Agencia Creativa de Alto Rendimiento" },
          style: getDefaultStyle({
            fontSize: "52px",
            fontWeight: "900",
            textColor: "#ffffff",
            textAlign: "center",
            lineHeight: "1.1",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.PARAGRAPH,
          content: {
            text: "Creamos experiencias web ultra-rápidas que convierten visitantes en clientes. Diseño premium sin sacrificar rendimiento.",
          },
          style: getDefaultStyle({
            fontSize: "20px",
            textColor: "#94a3b8",
            textAlign: "center",
            maxWidth: "600px",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: { label: "Ver Proyectos", linkUrl: "#portfolio" },
          style: getDefaultStyle({
            backgroundColor: "#ffffff",
            textColor: "#0f172a",
            fontSize: "16px",
            fontWeight: "700",
            paddingTop: "14px",
            paddingBottom: "14px",
            paddingLeft: "28px",
            paddingRight: "28px",
            borderRadius: "8px",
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
        backgroundColor: "#ffffff",
        paddingTop: "64px",
        paddingBottom: "64px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Nuestros Servicios" },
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
            gap: "32px",
          }),
          children: [
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Proyectos Entregados",
                statValue: "150",
                statSuffix: "+",
              },
              style: getDefaultStyle({
                backgroundColor: "#f8fafc",
                textColor: "#4f46e5",
                borderRadius: "16px",
              }),
            },
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Clientes Felices",
                statValue: "98",
                statSuffix: "%",
              },
              style: getDefaultStyle({
                backgroundColor: "#f8fafc",
                textColor: "#059669",
                borderRadius: "16px",
              }),
            },
            {
              id: `el-${generateId()}`,
              type: ElementType.STAT_CARD,
              content: {
                text: "Años de Experiencia",
                statValue: "8",
                statSuffix: "+",
              },
              style: getDefaultStyle({
                backgroundColor: "#f8fafc",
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
        backgroundColor: "#f8fafc",
        paddingTop: "64px",
        paddingBottom: "64px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "¿Listo para tu próximo proyecto?" },
          style: getDefaultStyle({
            fontSize: "32px",
            fontWeight: "800",
            textColor: "#0f172a",
            textAlign: "center",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: { label: "Contáctanos Hoy", linkUrl: "#contact" },
          style: getDefaultStyle({
            backgroundColor: "#4f46e5",
            textColor: "#ffffff",
            fontSize: "16px",
            fontWeight: "700",
            paddingTop: "14px",
            paddingBottom: "14px",
            paddingLeft: "28px",
            paddingRight: "28px",
            borderRadius: "8px",
            marginTop: "16px",
          }),
        },
      ],
    },
  ];
}
