"use client";

import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/client";
import { useAuth } from "@/lib/AuthContext";
import { useRouter } from "next/navigation";
import { IconLogout } from "@tabler/icons-react";
import { Button } from "@premade/ui/components/button";

export function NavUser() {
  const { user } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await signOut(auth);
    router.replace("/login");
  }

  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-xs font-semibold text-gray-500 truncate max-w-[10rem]">
        {user?.email ?? ""}
      </span>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleLogout}
        className="size-8 cursor-pointer"
      >
        <IconLogout className="size-4 text-gray-500" />
      </Button>
    </div>
  );
}
