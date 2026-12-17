import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, PartyPopper } from 'lucide-react';
import { getLeaderboard, getNews, reactToPost, getNewsComments, postNewsComment } from '../api/client';
import type { LeaderboardEntry, NewsComment, NewsPost } from '../types';
import { useAuth } from '../context/AuthContext';
import { plural, timeAgo } from '../lib/format';
import { Avatar, Composer, Empty, Loading, Message, Meta, Notice } from '../components/kit';

const PAGE = 20;

// The API posts one of these when a challenge is published, and one when work is approved
const isNewChallenge = (p: NewsPost) => p.points_awarded === 0 && !!p.challenge_id;
const titleOf = (p: NewsPost) => p.title.replace(/^New Challenge:\s*/i, '');
const reactions = (p: NewsPost) => p.celebrate_count + p.comment_count;

function Post({ post: initial, userId }: { post: NewsPost; userId?: string }) {
  const [post, setPost] = useState(initial);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<NewsComment[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const isNew = isNewChallenge(post);
  const celebrated = post.my_reaction === 'celebrate';
  const name = post.author?.name ?? 'Unknown';

  const flip = () => setPost(p => {
    const on = p.my_reaction === 'celebrate';
    return { ...p, my_reaction: on ? null : 'celebrate', celebrate_count: p.celebrate_count + (on ? -1 : 1) };
  });

  const toggleComments = () => {
    setOpen(o => !o);
    if (comments) return;
    setLoadError(false);
    getNewsComments(post.id).then(setComments).catch(() => setLoadError(true));
  };

  return (
    <article className="panel post" id={`post-${post.id}`}>
      <div className="post__head">
        <Avatar name={name} me={post.user_id === userId} />
        <div>
          <b>{post.user_id === userId ? 'You' : name}</b> {isNew ? 'posted a challenge' : 'completed a challenge'}
          <Meta items={[post.author?.team, timeAgo(post.created_at)]} />
        </div>
        {post.points_awarded > 0 && <div className="points"><span className="points__value">+{post.points_awarded.toLocaleString()}</span> pts</div>}
      </div>

      <h2>{titleOf(post)}</h2>
      {post.content.trim() && <p className="prose post__text">{post.content.trim()}</p>}

      <div className="post__actions">
        {/* Flip straight away, and back again if the API refuses */}
        <button className="react" aria-pressed={celebrated} onClick={() => { flip(); reactToPost(post.id, 'celebrate').catch(flip); }}>
          <PartyPopper size={18} aria-hidden />Celebrate{post.celebrate_count > 0 && <span>{post.celebrate_count}</span>}
        </button>
        <button className="react" aria-expanded={open} onClick={toggleComments}>
          <MessageCircle size={18} aria-hidden />Comment{post.comment_count > 0 && <span>{post.comment_count}</span>}
        </button>
      </div>

      {open && (
        <div className="post__comments">
          {loadError ? <Notice>Could not load comments. Close this and try again.</Notice>
            : !comments ? <p className="field__hint">Loading comments…</p>
            : (
              <>
                {comments.length > 0 && (
                  <div className="thread">
                    {comments.map(c => (
                      <Message key={c.id} name={c.author?.name ?? 'Unknown'} notes={[c.author?.team, timeAgo(c.created_at)]} text={c.message} />
                    ))}
                  </div>
                )}
                <Composer
                  label="Comment"
                  placeholder="Write a comment"
                  onSend={async text => {
                    const comment = await postNewsComment(post.id, text);
                    setComments(prev => [...(prev ?? []), comment]);
                    setPost(p => ({ ...p, comment_count: p.comment_count + 1 }));
                  }}
                />
              </>
            )}
        </div>
      )}
    </article>
  );
}

export default function NewsFeed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<NewsPost[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0); // counts posts asked for, so it stays right if one is deleted
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);

  const load = async (from: number) => {
    setLoadError(false);
    setLoadingMore(true);
    try {
      const res = await getNews(from, PAGE);
      setPosts(prev => from === 0 ? res.posts : [...(prev ?? []), ...res.posts]);
      setHasMore(res.hasMore);
      setOffset(from + PAGE);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    load(0);
    getLeaderboard('month').then(data => setLeaders(data.slice(0, 5))).catch(() => {}); // the feed works without it
  }, []);

  if (!posts) {
    return loadError
      ? <Empty title="Could not load the news feed" action={<button className="btn btn--primary" onClick={() => load(0)}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading news…" />;
  }

  const popular = posts.filter(p => reactions(p) > 0).sort((a, b) => reactions(b) - reactions(a)).slice(0, 3);
  const hasRail = leaders.length > 0 || popular.length > 0;

  return (
    <div className={hasRail ? 'with-rail' : undefined}>
      <div className="stack">
        {posts.length === 0 && (
          <Empty title="Nothing here yet" action={<Link className="btn btn--primary" to="/challenges">Browse challenges</Link>}>
            New challenges and approved work show up here.
          </Empty>
        )}
        {posts.map(p => <Post key={p.id} post={p} userId={user?.id} />)}
        {posts.length > 0 && loadError && <Notice>Could not load more posts. Try again.</Notice>}
        {hasMore && (
          <button className="btn btn--secondary" onClick={() => load(offset)} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more posts'}</button>
        )}
      </div>

      {hasRail && (
        <aside className="rail stack">
          {leaders.length > 0 && (
            <section className="panel">
              <div className="panel__head"><h2>Top this month</h2></div>
              <ol>
                {leaders.map(e => (
                  <li key={e.user_id}><span className="rail__place">{e.rank}</span><span className="rail__name">{e.user_id === user?.id ? 'You' : e.name}</span><b>{e.points.toLocaleString()} pts</b></li>
                ))}
              </ol>
              <div className="rail__foot"><Link className="link" to="/leaderboard">See the leaderboard</Link></div>
            </section>
          )}
          {popular.length > 0 && (
            <section className="panel">
              <div className="panel__head"><h2>Popular recent posts</h2></div>
              <ol>
                {popular.map(p => (
                  <li key={p.id}>
                    <button className="rail__name" onClick={() => document.getElementById(`post-${p.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{titleOf(p)}</button>
                    <span>{plural(reactions(p), 'reaction')}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      )}
    </div>
  );
}
