import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const xmlToJson = (xml: string): string => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "text/xml");
  const errors = doc.getElementsByTagName("parsererror");
  if (errors.length) throw new Error("Invalid XML");

  const nodeToObj = (node: Element): any => {
    const obj: any = {};
    if (node.attributes.length) {
      obj["@attributes"] = {};
      for (let i = 0; i < node.attributes.length; i++) {
        const attr = node.attributes[i];
        obj["@attributes"][attr.name] = attr.value;
      }
    }
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType === 1) {
        const key = child.nodeName;
        const val = nodeToObj(child as Element);
        if (obj[key]) {
          if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
          obj[key].push(val);
        } else {
          obj[key] = val;
        }
      } else if (child.nodeType === 3 && child.textContent?.trim()) {
        if (Object.keys(obj).length === 0) return child.textContent.trim();
        obj["#text"] = child.textContent.trim();
      }
    }
    return obj;
  };

  return JSON.stringify({ [doc.documentElement.nodeName]: nodeToObj(doc.documentElement) }, null, 2);
};

const XmlToJson = () => (
  <DevToolLayout
    title="XML to JSON Converter"
    description="Convert XML data to JSON format"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/xml-to-json"
    inputLabel="XML Input"
    outputLabel="JSON Output"
    inputLanguage="xml"
    outputLanguage="json"
    inputPlaceholder='<root><name>John</name><age>30</age></root>'
    actionLabel="Convert to JSON"
    process={xmlToJson}
    showSizeStats
    liveProcess
  />
);

export default XmlToJson;
