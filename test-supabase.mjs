import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    }
);

const { data, error } = await supabase
    .from('events')
    .select('id, name')
    .limit(1);

if (error) {
    console.error('Erreur Supabase:', error.message);
    process.exitCode = 1;
} else {
    console.log('Connexion Supabase reussie !');
    console.log(data);
}
