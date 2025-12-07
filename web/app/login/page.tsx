'use client';

import { SignIn } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-white">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Logo width={240} height={72} variant="full" />
          </div>
        </div>
        <SignIn 
          routing="path"
          path="/login"
          signUpUrl="/sign-up"
          afterSignInUrl="/"
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "shadow-lg border-2 border-gray-100",
            },
          }}
        />
      </div>
    </div>
  );
}

