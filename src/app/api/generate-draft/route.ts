import { NextResponse } from 'next/server';
import { generateTaskDraft } from '@/lib/gemini';

export async function POST(request: Request) {
  try {
    const { title, sourceEvent } = await request.json();
    if (!title) {
      return NextResponse.json({ error: 'Missing title' }, { status: 400 });
    }
    const draft = await generateTaskDraft(title, sourceEvent ?? '');
    return NextResponse.json({ draft });
  } catch (error) {
    console.error('Draft generation API error:', error);
    return NextResponse.json({ error: 'Failed to generate draft' }, { status: 500 });
  }
}
