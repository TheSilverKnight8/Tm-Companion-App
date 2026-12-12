import { Info, Layers, SlidersHorizontal } from 'lucide-react';
import { HomeLayout } from '../components/Layout';
import { ButtonLink } from '../components/ui';
import { APP_NAME } from '../config';

export default function Home() {
  return (
    <HomeLayout>
      <div className="animate-rise">
        <p className="label-caps text-accent">Companion for a physical game of Terraforming Mars</p>
        <h1 className="mt-1.5 text-4xl sm:text-5xl">{APP_NAME}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">Tracker, strategizer and card library on one phone. Set up a game, or look up any card.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink to="/setup" variant="primary" size="lg" press>
            <SlidersHorizontal className="size-5" /> Setup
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
