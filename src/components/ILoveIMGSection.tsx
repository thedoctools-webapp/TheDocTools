import { ImageIcon } from "lucide-react";
import { Button } from "./ui/button";

const ILoveIMGSection = () => {
  return (
    <section className="py-24 bg-secondary/50">
      <div className="container max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1 relative">
            <div className="aspect-square bg-primary/20 rounded-full absolute left-0 bottom-0 -z-10 -translate-x-12 translate-y-12 blur-3xl opacity-50"></div>
            <div className="bg-card p-8 rounded-xl shadow-xl border border-border flex flex-col gap-6 relative z-10">
              <div className="flex gap-4 mb-4">
                <div className="h-16 w-16 bg-primary/10 rounded-lg flex items-center justify-center">
                  <ImageIcon className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-2 flex-1 pt-2">
                  <div className="h-4 w-1/3 bg-muted rounded"></div>
                  <div className="h-3 w-1/2 bg-muted rounded"></div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="aspect-square bg-muted rounded border border-border"></div>
                ))}
              </div>
            </div>
          </div>

          <div className="order-1 md:order-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="text-xl font-bold text-foreground">i<span className="text-primary">❤️</span>IMG</div>
            </div>
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-6 text-foreground">
              Image editing made simple
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Compress, resize, crop and convert your images with just a few clicks. The easiest way to edit your photos online.
            </p>
            
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 py-6 text-lg rounded-md">
              Go to iLoveIMG
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ILoveIMGSection;
