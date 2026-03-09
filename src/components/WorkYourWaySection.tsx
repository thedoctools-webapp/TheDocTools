import { Monitor, Smartphone, Building2 } from "lucide-react";

const WorkYourWaySection = () => {
  return (
    <section className="py-24 bg-muted/50">
      <div className="container max-w-6xl">
        <h2 className="text-3xl md:text-4xl font-display font-bold text-center mb-16">
          Work your way
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
          <div className="flex flex-col items-center">
            <div className="h-48 w-full bg-background rounded-lg border flex items-center justify-center mb-6 shadow-sm">
              <Monitor className="h-16 w-16 text-muted-foreground/30" />
            </div>
            <h3 className="text-xl font-bold mb-3">Work offline with Desktop</h3>
            <p className="text-muted-foreground">
              Work with your PDF documents offline with our desktop application. Available for Windows and Mac.
            </p>
          </div>
          
          <div className="flex flex-col items-center">
            <div className="h-48 w-full bg-background rounded-lg border flex items-center justify-center mb-6 shadow-sm">
              <Smartphone className="h-16 w-16 text-muted-foreground/30" />
            </div>
            <h3 className="text-xl font-bold mb-3">On-the-go with Mobile</h3>
            <p className="text-muted-foreground">
              Get the app and work on your PDFs from anywhere. Available on iOS and Android.
            </p>
          </div>
          
          <div className="flex flex-col items-center">
            <div className="h-48 w-full bg-background rounded-lg border flex items-center justify-center mb-6 shadow-sm">
              <Building2 className="h-16 w-16 text-muted-foreground/30" />
            </div>
            <h3 className="text-xl font-bold mb-3">Built for business</h3>
            <p className="text-muted-foreground">
              Empower your team with a complete PDF solution tailored to your business needs.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WorkYourWaySection;
