import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if this is the first user in the system
    const { count } = await supabaseClient
      .from('user_roles')
      .select('*', { count: 'exact', head: true });

    if (count === 0) {
      // First user becomes admin
      const { error: roleError } = await supabaseClient
        .from('user_roles')
        .insert({ user_id: user.id, role: 'admin' });

      if (roleError) throw roleError;

      return new Response(
        JSON.stringify({ message: 'Admin role assigned successfully', role: 'admin' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // Check if user already has a role
      const { data: existingRole } = await supabaseClient
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (existingRole) {
        return new Response(
          JSON.stringify({ message: 'User already has a role', role: existingRole.role }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Assign staff role to subsequent users
      const { error: roleError } = await supabaseClient
        .from('user_roles')
        .insert({ user_id: user.id, role: 'staff' });

      if (roleError) throw roleError;

      return new Response(
        JSON.stringify({ message: 'Staff role assigned successfully', role: 'staff' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
