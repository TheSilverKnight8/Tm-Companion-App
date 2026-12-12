import { Info, Layers, Play, SlidersHorizontal } from 'lucide-react';
import { HomeLayout } from '../components/Layout';
import { ButtonLink } from '../components/ui';
import { APP_NAME } from '../config';
import { savedGameExists } from '../game/saved';

export default function Home() {
  const saved = savedGameExists();
  return (
    <HomeLayout>
      <div className="animate-rise">
        <p className="label-caps text-accent">Companion for a physical game of Terraforming Mars</p>
        <h1 className="mt-1.5 text-4xl sm:text-5xl">{APP_NAME}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">Tracker, strategizer and card library on one phone. Set up a game, or look up any card.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {saved && (
            <ButtonLink to="/resources" variant="primary" size="lg" press>
              <Play className="size-5" /> Continue game
            </ButtonLink>
          )}
          <ButtonLink to="/setup" variant={saved ? 'secondary' : 'primary'} size="lg" press>
            <SlidersHorizontal className="size-5" /> {saved ? 'New game' : 'Setup'}
          </ButtonLink>
          <ButtonLink to="/cards" variant="secondary" size="lg" press>
            <Layers className="size-5" /> Card library
          </ButtonLink>
          <ButtonLink to="/about" variant="ghost" size="lg">
            <Info className="size-5" /> About
          </ButtonLink>
        </div>
      </div>
    </HomeLayout>
  );
}
