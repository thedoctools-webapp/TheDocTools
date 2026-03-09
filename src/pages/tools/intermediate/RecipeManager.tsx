import { useState } from "react";
import { ChefHat, Plus, Edit2, Trash2, Save, X, Clock, Users, Search } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Recipe {
  id: string;
  name: string;
  category: string;
  prepTime: number;
  servings: number;
  ingredients: string[];
  instructions: string;
  createdAt: string;
}

const categories = ["Breakfast", "Lunch", "Dinner", "Dessert", "Snacks", "Drinks"];

const RecipeManager = () => {
  const [recipes, setRecipes] = useLocalStorage<Recipe[]>("recipe-manager", []);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Dinner");
  const [prepTime, setPrepTime] = useState("");
  const [servings, setServings] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [instructions, setInstructions] = useState("");

  const resetForm = () => {
    setName("");
    setCategory("Dinner");
    setPrepTime("");
    setServings("");
    setIngredients("");
    setInstructions("");
    setEditingRecipe(null);
    setIsCreating(false);
  };

  const startCreate = () => {
    resetForm();
    setIsCreating(true);
    setSelectedRecipe(null);
  };

  const startEdit = (recipe: Recipe) => {
    setName(recipe.name);
    setCategory(recipe.category);
    setPrepTime(recipe.prepTime.toString());
    setServings(recipe.servings.toString());
    setIngredients(recipe.ingredients.join("\n"));
    setInstructions(recipe.instructions);
    setEditingRecipe(recipe);
    setIsCreating(false);
    setSelectedRecipe(null);
  };

  const saveRecipe = () => {
    if (!name.trim() || !instructions.trim()) return;

    const recipeData = {
      name,
      category,
      prepTime: parseInt(prepTime) || 30,
      servings: parseInt(servings) || 4,
      ingredients: ingredients.split("\n").filter((i) => i.trim()),
      instructions,
    };

    if (editingRecipe) {
      setRecipes((prev) =>
        prev.map((r) => (r.id === editingRecipe.id ? { ...r, ...recipeData } : r))
      );
    } else {
      setRecipes((prev) => [
        { id: Date.now().toString(), ...recipeData, createdAt: new Date().toISOString() },
        ...prev,
      ]);
    }
    resetForm();
  };

  const deleteRecipe = (id: string) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
    if (selectedRecipe?.id === id) setSelectedRecipe(null);
  };

  const filteredRecipes = recipes.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "All" || r.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const isEditing = isCreating || editingRecipe !== null;

  if (isEditing) {
    return (
      <UtilityToolLayout title="Recipe Manager" description="Create and organize your favorite recipes" icon={ChefHat} colorClass="bg-orange-500">
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">{editingRecipe ? "Edit Recipe" : "New Recipe"}</h2>
            <Button variant="ghost" onClick={resetForm}><X className="h-4 w-4" /> Cancel</Button>
          </div>
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Recipe name" />
            <div className="grid grid-cols-3 gap-4">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} placeholder="Prep (min)" />
              <Input type="number" value={servings} onChange={(e) => setServings(e.target.value)} placeholder="Servings" />
            </div>
            <Textarea value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="Ingredients (one per line)" className="min-h-[100px]" />
            <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Cooking instructions..." className="min-h-[150px]" />
            <Button onClick={saveRecipe} className="w-full"><Save className="h-4 w-4" /> Save Recipe</Button>
          </div>
        </div>
      </UtilityToolLayout>
    );
  }

  if (selectedRecipe) {
    return (
      <UtilityToolLayout title="Recipe Manager" description="Create and organize your favorite recipes" icon={ChefHat} colorClass="bg-orange-500">
        <div className="space-y-6 max-w-2xl mx-auto">
          <Button variant="ghost" onClick={() => setSelectedRecipe(null)}>← Back to recipes</Button>
          <div className="rounded-xl border bg-card p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-sm text-primary font-medium">{selectedRecipe.category}</span>
                <h2 className="text-2xl font-bold">{selectedRecipe.name}</h2>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => startEdit(selectedRecipe)}><Edit2 className="h-4 w-4" /></Button>
                <Button variant="outline" size="sm" onClick={() => deleteRecipe(selectedRecipe.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
            <div className="flex gap-4 text-sm text-muted-foreground mb-6">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {selectedRecipe.prepTime} min</span>
              <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {selectedRecipe.servings} servings</span>
            </div>
            <div className="mb-6">
              <h3 className="font-semibold mb-2">Ingredients</h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                {selectedRecipe.ingredients.map((ing, i) => <li key={i}>{ing}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Instructions</h3>
              <p className="text-muted-foreground whitespace-pre-wrap">{selectedRecipe.instructions}</p>
            </div>
          </div>
        </div>
      </UtilityToolLayout>
    );
  }

  return (
    <UtilityToolLayout title="Recipe Manager" description="Create and organize your favorite recipes" icon={ChefHat} colorClass="bg-orange-500">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search recipes..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Categories</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={startCreate}><Plus className="h-4 w-4" /> Add Recipe</Button>
        </div>

        {filteredRecipes.length === 0 ? (
          <div className="text-center py-12 rounded-xl border bg-card">
            <ChefHat className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No recipes yet. Add your first recipe!</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredRecipes.map((recipe) => (
              <button key={recipe.id} onClick={() => setSelectedRecipe(recipe)} className="text-left rounded-xl border bg-card p-4 hover:border-primary transition-colors">
                <span className="text-xs text-primary font-medium">{recipe.category}</span>
                <h3 className="text-lg font-semibold mb-2">{recipe.name}</h3>
                <div className="flex gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {recipe.prepTime}m</span>
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {recipe.servings}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </UtilityToolLayout>
  );
};

export default RecipeManager;
