import { useMutation } from "@tanstack/react-query";

import { useSession } from "@/context/session";
import { authApi } from "@/lib/api";
import type { LoginInput, LoginResponse, RegisterInput } from "@/lib/api";

/**
 * Signs in and hands the session to the provider, which owns the token. The
 * hook itself never touches storage or the query cache.
 */
export function useLogin() {
  const { signIn } = useSession();

  return useMutation({
    mutationFn: (input: LoginInput) => authApi.login(input),
    onSuccess: (result: LoginResponse) =>
      signIn({
        token: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      }),
  });
}

/**
 * Registration does not return a token, so the account is signed in straight
 * after it is created.
 */
export function useRegister() {
  const { signIn } = useSession();

  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      await authApi.register(input);

      return authApi.login({ email: input.email, password: input.password });
    },
    onSuccess: (result: LoginResponse) =>
      signIn({
        token: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      }),
  });
}
