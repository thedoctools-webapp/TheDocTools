import { Zap } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const PageSpeedEstimator = () => (
  <DevToolLayout title="Page Speed Estimator" description="Estimate page load metrics from HTML size" icon={Zap} colorClass="bg-tool-dev-web" href="/page-speed-estimator"
    inputLabel="Paste HTML" outputLabel="Speed Estimates" inputPlaceholder="Paste your full HTML page source..." actionLabel="Estimate"
    process={(input) => {
      const size = new Blob([input]).size;
      const scripts = (input.match(/<script/gi) || []).length;
      const styles = (input.match(/<link[^>]+stylesheet|<style/gi) || []).length;
      const images = (input.match(/<img/gi) || []).length;
      const inlineStyles = (input.match(/style="/gi) || []).length;
      const sizeKB = (size / 1024).toFixed(1);
      const estimatedLoad = Math.max(0.5, size / 50000).toFixed(1);
      return `Page Speed Estimate\n${"─".repeat(30)}\nHTML Size: ${sizeKB} KB\nScripts: ${scripts}\nStylesheets: ${styles}\nImages: ${images}\nInline Styles: ${inlineStyles}\n\nEstimated TTFB: ~${(size / 100000 + 0.1).toFixed(1)}s\nEstimated FCP: ~${estimatedLoad}s\nEstimated LCP: ~${(parseFloat(estimatedLoad) + 0.5).toFixed(1)}s\n\nRecommendations:\n${scripts > 5 ? "⚠️ Too many scripts - consider bundling\n" : ""}${images > 10 ? "⚠️ Many images - use lazy loading\n" : ""}${inlineStyles > 5 ? "⚠️ Inline styles - move to CSS file\n" : ""}${size > 100000 ? "⚠️ Large HTML - consider minification\n" : ""}${scripts <= 5 && images <= 10 && size <= 100000 ? "✅ Looks good!\n" : ""}`;
    }} showSizeStats />
);
export default PageSpeedEstimator;
