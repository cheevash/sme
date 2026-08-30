const createMockSupabase = () => {
  const chainable = {
    select: () => chainable,
    eq: () => chainable,
    order: () => chainable,
    limit: () => chainable,
    maybeSingle: () => chainable,
    single: () => chainable,
    insert: () => chainable,
    update: () => chainable,
    delete: () => chainable,
    in: () => chainable,
    then: (resolve: any) => resolve({ data: null, error: null }),
  };

  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } }
      }),
      signOut: async () => {},
      signInWithPassword: async () => ({ data: null, error: { message: "DB Disabled" } }),
      signUp: async () => ({ data: null, error: { message: "DB Disabled" } }),
    },
    from: () => chainable,
    channel: () => ({
      on: () => ({ subscribe: () => {} }),
      subscribe: () => {},
      unsubscribe: () => {},
    }),
    removeChannel: () => {},
  } as any;
};

export const supabase = createMockSupabase();
