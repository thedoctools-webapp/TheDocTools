import { useState, createContext, useContext, ReactNode } from "react";
import { ShoppingCart, Plus, Minus, Trash2, CreditCard, ArrowLeft, Package } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
}

interface CartItem extends Product {
  quantity: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, qty: number) => void;
  clearCart: () => void;
  total: number;
}

const CartContext = createContext<CartContextType | null>(null);
const useCart = () => useContext(CartContext)!;

const products: Product[] = [
  { id: "1", name: "Wireless Headphones", price: 79.99, image: "🎧", category: "Electronics" },
  { id: "2", name: "Smart Watch", price: 199.99, image: "⌚", category: "Electronics" },
  { id: "3", name: "Laptop Stand", price: 49.99, image: "💻", category: "Accessories" },
  { id: "4", name: "Mechanical Keyboard", price: 129.99, image: "⌨️", category: "Electronics" },
  { id: "5", name: "Desk Lamp", price: 34.99, image: "💡", category: "Home" },
  { id: "6", name: "Coffee Mug", price: 14.99, image: "☕", category: "Home" },
  { id: "7", name: "Notebook Set", price: 19.99, image: "📓", category: "Office" },
  { id: "8", name: "USB Hub", price: 29.99, image: "🔌", category: "Accessories" },
];

function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useLocalStorage<CartItem[]>("ecommerce-cart", []);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    toast.success(`${product.name} added to cart`);
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const updateQuantity = (id: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: qty } : i)));
  };

  const clearCart = () => setCart([]);

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{ cart, addToCart, removeFromCart, updateQuantity, clearCart, total }}>
      {children}
    </CartContext.Provider>
  );
}

type View = "shop" | "cart" | "checkout";

function ShopView({ onViewCart }: { onViewCart: () => void }) {
  const { cart, addToCart } = useCart();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const categories = ["All", ...new Set(products.map((p) => p.category))];

  const filtered = selectedCategory === "All" ? products : products.filter((p) => p.category === selectedCategory);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex gap-2 flex-wrap">
          {categories.map((cat) => (
            <Button key={cat} variant={selectedCategory === cat ? "default" : "outline"} size="sm" onClick={() => setSelectedCategory(cat)}>
              {cat}
            </Button>
          ))}
        </div>
        <Button onClick={onViewCart} className="relative">
          <ShoppingCart className="h-4 w-4" />
          Cart
          {cart.length > 0 && (
            <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center">
              {cart.reduce((sum, i) => sum + i.quantity, 0)}
            </span>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {filtered.map((product) => (
          <div key={product.id} className="rounded-xl border bg-card p-4 flex flex-col">
            <div className="text-5xl text-center mb-3">{product.image}</div>
            <h3 className="font-semibold text-sm mb-1">{product.name}</h3>
            <p className="text-lg font-bold text-primary mb-3">${product.price}</p>
            <Button size="sm" className="mt-auto" onClick={() => addToCart(product)}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function CartView({ onBack, onCheckout }: { onBack: () => void; onCheckout: () => void }) {
  const { cart, removeFromCart, updateQuantity, total } = useCart();

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Continue Shopping
      </Button>

      {cart.length === 0 ? (
        <div className="text-center py-12">
          <ShoppingCart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Your cart is empty</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {cart.map((item) => (
              <div key={item.id} className="flex items-center gap-4 rounded-xl border bg-card p-4">
                <span className="text-3xl">{item.image}</span>
                <div className="flex-1">
                  <h3 className="font-semibold">{item.name}</h3>
                  <p className="text-primary font-bold">${item.price}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-semibold">{item.quantity}</span>
                  <Button variant="outline" size="icon" onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <Button variant="ghost" size="icon" onClick={() => removeFromCart(item.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="rounded-xl border bg-card p-6">
            <div className="flex justify-between text-lg mb-4">
              <span>Total</span>
              <span className="font-bold">${total.toFixed(2)}</span>
            </div>
            <Button className="w-full" size="lg" onClick={onCheckout}>
              <CreditCard className="h-4 w-4" /> Proceed to Checkout
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function CheckoutView({ onBack, onComplete }: { onBack: () => void; onComplete: () => void }) {
  const { total, clearCart } = useCart();

  const handleComplete = () => {
    clearCart();
    onComplete();
    toast.success("Order placed successfully!");
  };

  return (
    <div className="max-w-md mx-auto space-y-6">
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Back to Cart
      </Button>

      <div className="rounded-xl border bg-card p-6 text-center">
        <Package className="h-16 w-16 mx-auto text-primary mb-4" />
        <h2 className="text-xl font-bold mb-2">Complete Your Order</h2>
        <p className="text-muted-foreground mb-6">This is a demo checkout. Click below to simulate order completion.</p>
        <div className="text-3xl font-bold text-primary mb-6">${total.toFixed(2)}</div>
        <Button className="w-full" size="lg" onClick={handleComplete}>
          Place Order
        </Button>
      </div>
    </div>
  );
}

function EcommerceContent() {
  const [view, setView] = useState<View>("shop");

  return (
    <>
      {view === "shop" && <ShopView onViewCart={() => setView("cart")} />}
      {view === "cart" && <CartView onBack={() => setView("shop")} onCheckout={() => setView("checkout")} />}
      {view === "checkout" && <CheckoutView onBack={() => setView("cart")} onComplete={() => setView("shop")} />}
    </>
  );
}

const EcommerceCart = () => {
  return (
    <UtilityToolLayout
      title="E-commerce Cart"
      description="Product list with cart and checkout simulation"
      icon={ShoppingCart}
      colorClass="bg-emerald-500"
    >
      <CartProvider>
        <EcommerceContent />
      </CartProvider>
    </UtilityToolLayout>
  );
};

export default EcommerceCart;
