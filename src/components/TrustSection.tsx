const TrustSection = () => {
  return (
    <section className="py-24 bg-white border-b">
      <div className="container max-w-6xl text-center">
        <h2 className="text-3xl font-display font-bold mb-12 text-slate-900">
          The PDF software trusted by millions of users
        </h2>
        
        <p className="text-lg text-slate-600 max-w-3xl mx-auto mb-16">
          ILovePDF is your number one web app for editing PDF with ease. Enjoy all the tools you need to work efficiently with your digital documents while keeping your data safe and secure.
        </p>

        <div className="flex flex-wrap justify-center gap-8 md:gap-16 opacity-50 grayscale">
          {/* Placeholder for partner logos */}
          <div className="h-8 w-32 bg-slate-200 rounded"></div>
          <div className="h-8 w-24 bg-slate-200 rounded"></div>
          <div className="h-8 w-36 bg-slate-200 rounded"></div>
          <div className="h-8 w-28 bg-slate-200 rounded"></div>
          <div className="h-8 w-32 bg-slate-200 rounded"></div>
        </div>
      </div>
    </section>
  );
};

export default TrustSection;
