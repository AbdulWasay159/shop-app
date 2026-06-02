import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createToken, verifyPassword, COOKIE_NAME } from '@/lib/auth'

// Simple in-memory rate limiter
const attempts = new Map<string, { count: number; resetAt: number }>()

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? 'unknown'
  const now = Date.now()
  const att = attempts.get(ip)

  if (att && att.resetAt > now && att.count >= 5) {
    return NextResponse.json({ error: 'Too many login attempts. Wait 15 minutes.' }, { status: 429 })
  }

  const fail = () => {
    const cur = attempts.get(ip) ?? { count: 0, resetAt: now + 15 * 60 * 1000 }
    attempts.set(ip, { count: cur.count + 1, resetAt: cur.resetAt })
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { email, password } = body

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }

    const { data: user, error } = await supabaseAdmin
  .from('users')
  .select('id, name, email, password_hash, role, is_active')
  .eq('email', email.toLowerCase().trim())
  .single()

console.log("Query Error:", error)
console.log("User Found:", !!user)

if (user) {
  console.log("Email:", user.email)
  console.log("Active:", user.is_active)
}

if (error || !user || !user.is_active) return fail()

const valid = await verifyPassword(password, user.password_hash)

console.log("Password Valid:", valid)

if (!valid) return fail()

    attempts.delete(ip)

    const token = await createToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    })

    const res = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    })

    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 8,
      path: '/',
    })

    return res
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
