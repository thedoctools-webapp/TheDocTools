import { Link } from "react-router-dom";
import { categories } from "@/lib/toolCategories";

const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const FooterToolsMenu = () => (
  <div className="border-b bg-card pt-12 pb-8">
    <div className="container max-w-6xl">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {categories.map((cat) => (
          <div key={cat.label}>
            <h4 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              {cat.label}
            </h4>
            <ul className="space-y-2">
              {cat.tools.map((tool) => {
                const Icon = tool.icon;
                const cssVar = cssVarFromClass(tool.colorClass);
                return (
                  <li key={tool.href}>
                    <Link
                      to={tool.href}
                      className="group/ft flex items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Icon
                        className="h-3.5 w-3.5 shrink-0 transition-transform group-hover/ft:scale-110"
                        strokeWidth={1.8}
                        style={{ color: `hsl(var(${cssVar}))` }}
                      />
                      <span className="truncate">{tool.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default FooterToolsMenu;
