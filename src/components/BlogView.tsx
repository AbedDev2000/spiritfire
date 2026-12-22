import React, { useState } from 'react';
import { Eye, Heart, MessageCircle, Newspaper, Send, X } from 'lucide-react';
import type { BlogPost } from '../types';
import type { BlogCommentItem } from '../lib/api';
import { resolveImageUrl } from '../lib/mediaAssets';

interface BlogViewProps {
  posts: BlogPost[];
  commentsMap: Record<string, BlogCommentItem[]>;
  onLikePost: (postId: string) => Promise<void>;
  onViewPost: (postId: string) => Promise<void>;
  onAddComment: (postId: string, author: string, text: string) => Promise<void>;
}

const CATEGORIES = ['Toutes', 'Nouvelles', 'Méditations', 'Articles Spirituels', 'Témoignages'];

export const BlogView: React.FC<BlogViewProps> = ({
  posts,
  commentsMap,
  onLikePost,
  onViewPost,
  onAddComment,
}) => {
  const [category, setCategory] = useState('Toutes');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [author, setAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = category === 'Toutes' ? posts : posts.filter((p) => p.category === category);
  const featured = posts.find((p) => p.isFeatured) || posts[0];

  const openPost = (post: BlogPost) => {
    setActivePost(post);
    onViewPost(post.id).catch(() => {});
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !author.trim() || !commentText.trim()) return;
    setSubmitting(true);
    try {
      await onAddComment(activePost.id, author.trim(), commentText.trim());
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  const currentComments = activePost ? commentsMap[activePost.id] || [] : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Actualités & Méditations
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Journal du Ministère
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0]">
          Annonces officielles, réflexions bibliques et témoignages de notre communauté.
        </p>
      </header>

      {/* Featured Article */}
      {featured && category === 'Toutes' && (
        <article
          onClick={() => openPost(featured)}
          className="cursor-pointer grid grid-cols-1 lg:grid-cols-2 gap-8 items-center rounded-2xl overflow-hidden bg-[#f3ede4] dark:bg-[#171412] group"
        >
          <div className="aspect-[16/10] lg:aspect-auto lg:h-full overflow-hidden bg-[#1a1614]">
            <img
              src={resolveImageUrl(featured.image, 'concert')}
              alt={featured.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <div className="p-6 sm:p-10 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
              À la Une · {featured.category}
            </p>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] leading-snug">
              {featured.title}
            </h2>
            <p className="text-sm sm:text-base text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
              {featured.excerpt}
            </p>
            <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
              {featured.author} · {featured.date} · {featured.readTime}
            </p>
          </div>
        </article>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-4">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              category === cat
                ? 'bg-[#c62828] text-white'
                : 'text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-14 text-center space-y-3">
          <Newspaper className="w-9 h-9 mx-auto text-[#c62828] dark:text-[#f2be22]" />
          <p className="text-sm text-[#5c4f47] dark:text-[#a8988d]">
            Aucun article dans cette catégorie pour le moment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((post) => (
            <article
              key={post.id}
              onClick={() => openPost(post)}
              className="group cursor-pointer flex flex-col space-y-3"
            >
              <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#1a1614]">
                <img
                  src={resolveImageUrl(post.image, 'concert')}
                  alt={post.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                {post.category} · {post.date}
              </p>
              <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] group-hover:text-[#c62828] dark:group-hover:text-[#f2be22] transition-colors">
                {post.title}
              </h3>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] line-clamp-2 flex-1">
                {post.excerpt}
              </p>
              <div className="flex items-center gap-4 text-xs text-[#6e5f56] dark:text-[#9c8d82] tabular-nums pt-1">
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {post.views}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> {post.likes}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" /> {(commentsMap[post.id] || []).length}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="max-w-3xl w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-[#191614] rounded-2xl border border-[#e6ddd2] dark:border-[#2c2521] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/8] bg-[#1a1614]">
              <img
                src={resolveImageUrl(activePost.image, 'concert')}
                alt={activePost.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setActivePost(null)}
                aria-label="Fermer"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                  {activePost.category} · {activePost.date} · {activePost.readTime}
                </p>
                <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  {activePost.title}
                </h2>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                  Par {activePost.author} — {activePost.authorRole}
                </p>
              </div>

              <div className="whitespace-pre-line text-base leading-relaxed text-[#2f2722] dark:text-[#e6dcd2]">
                {activePost.content}
              </div>

              <div className="flex items-center gap-4 pt-4 border-t border-[#e8dfd4] dark:border-[#2a2420]">
                <button
                  onClick={() => onLikePost(activePost.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#c62828]/10 hover:bg-[#c62828]/20 text-[#c62828] dark:text-[#ff837f] text-sm font-bold transition-colors tabular-nums"
                >
                  <Heart className="w-4 h-4" />
                  <span>Soutenir ({posts.find((p) => p.id === activePost.id)?.likes ?? activePost.likes})</span>
                </button>
              </div>

              {/* Comments Section */}
              <div className="space-y-4 pt-4 border-t border-[#e8dfd4] dark:border-[#2a2420]">
                <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  Commentaires ({currentComments.length})
                </h3>
                <form onSubmit={handleComment} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Votre nom"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#12100f] border border-[#ddd3c6] dark:border-[#302924] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Partagez un mot d’encouragement..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      required
                      className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#12100f] border border-[#ddd3c6] dark:border-[#302924] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
                <div className="space-y-3">
                  {currentComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-lg bg-[#f6f1ea] dark:bg-[#131110] space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">{c.author}</span>
                        <span className="text-[#7c6c62] dark:text-[#8f8075]">{c.date}</span>
                      </div>
                      <p className="text-sm text-[#4a3e37] dark:text-[#cfc3b8]">{c.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
