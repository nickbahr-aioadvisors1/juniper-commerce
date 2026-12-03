import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getStory, STORIES } from '@/lib/story/stories';
import { StoryPlayer } from '@/components/story/StoryPlayer';

export function generateStaticParams() {
  return STORIES.map(s => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const story = getStory(id);
  return { title: story ? `${story.title} | Juniper × onX` : 'Story | Juniper × onX', description: story?.summary };
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getStory(id)) notFound();
  return <StoryPlayer storyId={id} />;
}
