import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { requireEnv, randomPassword } from './lib/env';

// Load env vars
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('❌ Missing Supabase environment variables (URL or Service Key)');
  process.exit(1);
}

// Service role client needed for Admin User creation
const supabase = createClient(supabaseUrl, serviceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Credentials come from the environment, never from source (this repo is public).
// ADMIN_PASSWORD is optional: when unset, a random password is generated for a
// NEW user and printed once. An EXISTING user's password is only changed when
// ADMIN_PASSWORD is set, which makes this script usable for password rotation.
const EMAIL = requireEnv('ADMIN_EMAIL', 'The email address of the admin account to create or update.');
const PASSWORD_FROM_ENV = process.env.ADMIN_PASSWORD;
const PASSWORD = PASSWORD_FROM_ENV || randomPassword();

if (PASSWORD_FROM_ENV && PASSWORD_FROM_ENV.length < 12) {
  console.error('❌ ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

async function main() {
  console.log(`🔑 Provisioning Admin User: ${EMAIL}`);

  // 1. Create Supabase Auth User
  // We use admin.createUser to skip email verification if possible/configured
  const { data: { user }, error: createError } = await supabase.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true
  });

  let userId = user?.id;
  let userAlreadyExisted = false;

  if (createError) {
      console.log(`   ℹ️ User creation note: ${createError.message}`);
      // If user already exists, try to fetch ID
      if (createError.message.includes("already registered") || createError.code === 'email_exists') {
          const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
          if (listError) {
             console.error('❌ Could not list users:', listError.message);
             process.exit(1);
          }
          const existingUser = users.find(u => u.email?.toLowerCase() === EMAIL.toLowerCase());
          if (existingUser) {
              userId = existingUser.id;
              userAlreadyExisted = true;
              console.log(`   ✅ Found existing user ID: ${userId}`);
              if (PASSWORD_FROM_ENV) {
                const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
                  password: PASSWORD_FROM_ENV,
                });
                if (updateError) {
                  console.error('❌ Failed to update password:', updateError.message);
                  process.exit(1);
                }
                console.log('   🔁 Password updated from ADMIN_PASSWORD.');
              } else {
                console.log('   ℹ️ Password left unchanged (set ADMIN_PASSWORD to rotate it).');
              }
          } else {
             console.error('❌ Could not find existing user ID.');
             process.exit(1);
          }
      } else {
          console.error('❌ Critical error creating user:', createError);
          process.exit(1);
      }
  } else {
      console.log(`   ✅ Created new Auth User: ${userId}`);
  }

  if (!userId) {
      console.error('❌ No User ID found. Aborting.');
      process.exit(1);
  }

  // 2. Insert into public.admins table
  console.log('🛡️  Adding to public.admins table...');
  
  const { error: insertError } = await supabase
    .from('admins')
    .insert({ id: userId })
    .select()
    .single();

  if (insertError) {
      if (insertError.code === '23505') { // Unique violation
        console.log('   ✅ User is already in admins table.');
      } else {
        console.error('❌ Failed to add to admins table:', insertError.message);
        process.exit(1);
      }
  } else {
      console.log('   ✅ User promoted to Admin.');
  }

  console.log('\n🎉 Admin Ready');
  console.log(`   Email: ${EMAIL}`);
  if (!PASSWORD_FROM_ENV && !userAlreadyExisted) {
    // Shown once only; store it in a password manager, never in the repo.
    console.log(`   Generated password (shown once): ${PASSWORD}`);
  }
}

main();
