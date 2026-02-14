import { protectedProcedure, publicProcedure, router } from "../index";
import { instagramRouter } from "./instagram";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  privateData: protectedProcedure.query(({ ctx }) => {
    return {
      message: "This is private",
      user: ctx.session.user,
    };
  }),
  instagram: instagramRouter,
});
export type AppRouter = typeof appRouter;
