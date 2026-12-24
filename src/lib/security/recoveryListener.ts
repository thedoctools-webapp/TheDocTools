// Registered when the app starts, before any page mounts, so the recovery
// event is not missed while the reset page is still loading.
import { supabase } from "@/integrations/supabase/client";
import { clearRecovery, markRecovery } from "./recoveryState";

supabase.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") markRecovery();
  else if (event === "SIGNED_OUT") clearRecovery();
});
