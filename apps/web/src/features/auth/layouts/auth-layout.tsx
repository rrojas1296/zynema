import { motion } from "motion/react";
import { Outlet, useMatch } from "react-router";
import AuthBackground from "@/assets/images/auth-background.jpg";
import { Brand } from "@/components/shared/brand";

export function AuthLayout() {
  const setup = useMatch("/setup/:step");
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <img
        src={AuthBackground}
        alt=""
        className="absolute inset-0 -z-20 h-full w-full object-cover"
        fetchPriority="high"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-background/65 via-background/90 to-background"
      />
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22 }}
        className={
          setup ? "w-full max-w-xl py-4 text-left" : "w-full max-w-[360px] py-6 text-center"
        }
      >
        <div className={setup ? "mb-8" : "mb-10"}>
          <Brand />
        </div>
        <Outlet />
      </motion.section>
    </main>
  );
}
