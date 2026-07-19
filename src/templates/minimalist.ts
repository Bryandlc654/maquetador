import { PageElement, ElementType } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";
import { generateId } from "../data";

export function getMinimalistTemplate(): PageElement[] {
  return [
    {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#ffffff",
        paddingTop: "120px",
        paddingBottom: "120px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Menos es Más" },
          style: getDefaultStyle({
            fontSize: "60px",
            fontWeight: "300",
            textColor: "#0f172a",
            textAlign: "center",
            lineHeight: "1.1",
            letterSpacing: "-0.02em",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.PARAGRAPH,
          content: {
            text: "Diseño minimalista que prioriza tu contenido. Velocidad extrema, cero distracciones.",
          },
          style: getDefaultStyle({
            fontSize: "18px",
            textColor: "#64748b",
            textAlign: "center",
            maxWidth: "480px",
            lineHeight: "1.8",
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
        paddingTop: "80px",
        paddingBottom: "80px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.SECTION,
          content: {},
          style: getDefaultStyle({
            backgroundColor: "transparent",
            maxWidth: "800px",
            gap: "48px",
            columnsLayout: "2-col",
          }),
          children: [
            {
              id: `el-${generateId()}`,
              type: ElementType.HEADING,
              content: { text: "Diseño Limpio" },
              style: getDefaultStyle({
                fontSize: "28px",
                fontWeight: "600",
                textColor: "#0f172a",
              }),
            },
            {
              id: `el-${generateId()}`,
              type: ElementType.PARAGRAPH,
              content: {
                text: "Cada elemento tiene un propósito. Sin ruido visual, sin código innecesario.",
              },
              style: getDefaultStyle({
                fontSize: "16px",
                textColor: "#64748b",
                lineHeight: "1.7",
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
        paddingTop: "96px",
        paddingBottom: "96px",
        maxWidth: "100%",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Empieza Ahora" },
          style: getDefaultStyle({
            fontSize: "40px",
            fontWeight: "700",
            textColor: "#ffffff",
            textAlign: "center",
          }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: { label: "Comenzar", linkUrl: "#start" },
          style: getDefaultStyle({
            backgroundColor: "transparent",
            textColor: "#ffffff",
            borderWidth: "1px",
            borderStyle: "solid",
            borderColor: "#ffffff",
            fontSize: "16px",
            fontWeight: "500",
            paddingTop: "14px",
            paddingBottom: "14px",
            paddingLeft: "32px",
            paddingRight: "32px",
            borderRadius: "0px",
            marginTop: "24px",
          }),
        },
      ],
    },
  ];
}
