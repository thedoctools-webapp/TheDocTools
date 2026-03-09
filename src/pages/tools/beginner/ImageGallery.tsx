import { useState } from "react";
import { Images, Search, X } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const images = [
  { id: 1, url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400", title: "Mountains", category: "Nature" },
  { id: 2, url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400", title: "Portrait", category: "People" },
  { id: 3, url: "https://images.unsplash.com/photo-1519125323398-675f0ddb6308?w=400", title: "Coffee", category: "Food" },
  { id: 4, url: "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=400", title: "Ocean", category: "Nature" },
  { id: 5, url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400", title: "Woman", category: "People" },
  { id: 6, url: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400", title: "Pizza", category: "Food" },
  { id: 7, url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400", title: "Forest", category: "Nature" },
  { id: 8, url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400", title: "Portrait 2", category: "People" },
  { id: 9, url: "https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=400", title: "Breakfast", category: "Food" },
  { id: 10, url: "https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=400", title: "Sunset", category: "Nature" },
  { id: 11, url: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=400", title: "Model", category: "People" },
  { id: 12, url: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400", title: "Pancakes", category: "Food" },
];

const categories = ["All", "Nature", "People", "Food"];

const ImageGallery = () => {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedImage, setSelectedImage] = useState<typeof images[0] | null>(null);

  const filteredImages = images.filter((img) => {
    const matchesSearch = img.title.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "All" || img.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <UtilityToolLayout
      title="Image Gallery"
      description="Browse and search through a curated image collection"
      icon={Images}
      colorClass="bg-pink-500"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search images..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                  selectedCategory === cat
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted hover:bg-muted/80"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredImages.length === 0 ? (
          <p className="text-center py-12 text-muted-foreground">No images found</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {filteredImages.map((img) => (
              <button
                key={img.id}
                onClick={() => setSelectedImage(img)}
                className="group relative aspect-square overflow-hidden rounded-xl border bg-muted"
              >
                <img
                  src={img.url}
                  alt={img.title}
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="absolute bottom-0 left-0 right-0 p-3">
                    <p className="text-white font-medium">{img.title}</p>
                    <p className="text-white/70 text-sm">{img.category}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
          <DialogContent className="max-w-3xl p-0 overflow-hidden">
            {selectedImage && (
              <div className="relative">
                <img
                  src={selectedImage.url.replace("w=400", "w=800")}
                  alt={selectedImage.title}
                  className="w-full h-auto"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6">
                  <h3 className="text-white text-xl font-semibold">{selectedImage.title}</h3>
                  <p className="text-white/70">{selectedImage.category}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </UtilityToolLayout>
  );
};

export default ImageGallery;
