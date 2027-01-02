import {
  createPhotoUpload,
  deletePhoto,
  getPhotos,
  PHOTO_MAX_BYTES,
  type PhotoStatus,
} from '@samepins/shared';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { PhotoUploads, useUploadQueue } from '..';
import { withProviders } from '~/test/providers';
import { server } from '~/test/msw';
import { problem } from '~/test/problem';

const BUCKET = 'https://photos.example.test/';
const THUMB = 'data:image/gif;base64,R0lGODlhAQABAIAAAISEhAAAACwAAAAAAQABAAACAkQBADs=';

vi.mock('heic-to/csp', () => ({
  heicTo: vi.fn(() => Promise.resolve(new Blob(['converted'], { type: 'image/jpeg' }))),
}));

/** The bucket takes files from our pages; asked first, because the page follows the progress. */
const fromBucket = (status: number) =>
  new HttpResponse(null, {
    status,
    headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST' },
  });

const uuid = (number: number) => `019b0000-0000-7000-8000-${String(number).padStart(12, '0')}`;

/** What the API and the bucket were asked. */
let asked: { types: string[]; sent: number; deleted: string[] };
let statuses: Map<string, Partial<PhotoStatus>>;

const ready = (): Partial<PhotoStatus> => ({
  status: 'ready',
  picture: { thumbUrl: THUMB, width: 480, height: 600 },
  gps: { latitude: 35.7, longitude: 139.8 },
});

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  asked = { types: [], sent: 0, deleted: [] };
  statuses = new Map();

  server.use(
    http.post(createPhotoUpload.path, async ({ request }) => {
      const { contentType } = (await request.json()) as { contentType: string };
      asked.types.push(contentType);

      return HttpResponse.json({
        photoId: uuid(asked.types.length),
        url: BUCKET,
        fields: { key: 'incoming/x' },
      });
    }),
    http.options(BUCKET, () => fromBucket(200)),
    http.post(BUCKET, () => {
      asked.sent += 1;

      return fromBucket(204);
    }),
    http.get(getPhotos.path, ({ request }) => {
      const ids = new URL(request.url).searchParams.get('ids')?.split(',') ?? [];
      const photos = ids.map((id) => ({
        id,
        status: 'uploading',
        picture: null,
        gps: null,
        ...statuses.get(id),
      }));

      return HttpResponse.json({ photos });
    }),
    http.delete(deletePhoto.path, ({ params }) => {
      asked.deleted.push(String(params['id']));

      return HttpResponse.json({ done: true });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const jpeg = (name = 'temple.jpg') => new File(['photo'], name, { type: 'image/jpeg' });

const onReady = vi.fn();

function Page({ room = 10 }: { room?: number }) {
  const queue = useUploadQueue({ purpose: 'guide', onReady });

  return <PhotoUploads queue={queue} place="stop-1" room={room} />;
}

async function open(room?: number) {
  onReady.mockClear();
  const user = userEvent.setup({
    advanceTimers: vi.advanceTimersByTime,
    applyAccept: false,
  });
  const view = render(await withProviders(<Page {...(room !== undefined && { room })} />));

  return {
    ...view,
    user,
    add: (...files: File[]) =>
      user.upload(screen.getByLabelText(/add photos/i, { selector: 'input' }), files),
  };
}

/** The next question about the photos. */
const nextLook = () => act(() => vi.advanceTimersByTimeAsync(2000));

describe('PhotoUploads', () => {
  it('sends a photo, waits until it is clean, and hands it over', async () => {
    const { add, container } = await open();
    await add(jpeg());

    expect(await screen.findByText('Getting it ready')).toBeVisible();
    expect(asked).toMatchObject({ types: ['image/jpeg'], sent: 1 });

    statuses.set(uuid(1), ready());
    await nextLook();

    expect(await screen.findByText('1 of 1 photos ready')).toBeVisible();
    expect(container.querySelector('img')).toHaveAttribute('src', THUMB);
    expect(onReady).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ place: 'stop-1', name: 'temple.jpg' }),
      expect.objectContaining({ id: uuid(1), gps: { latitude: 35.7, longitude: 139.8 } }),
    );
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("turns an iPhone's own format into a JPEG, even if the browser doesn't know it", async () => {
    const { add } = await open();
    await add(new File(['heic'], 'IMG_1.HEIC', { type: '' }));

    expect(await screen.findByText('Getting it ready')).toBeVisible();
    expect(asked.types).toEqual(['image/jpeg']);
  });

  it('says at once what it can’t send, and offers no second try', async () => {
    const { add } = await open();
    const big = jpeg('big.jpg');
    Object.defineProperty(big, 'size', { value: PHOTO_MAX_BYTES + 1 });
    await add(new File(['x'], 'film.mov', { type: 'video/quicktime' }), big);

    expect(await screen.findByText(/can’t use this kind of file/)).toBeVisible();
    expect(await screen.findByText(/bigger than 20 MB/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /again/ })).toBeNull();
    expect(asked.types).toEqual([]);
  });

  it('tries again after the photo did not arrive, and deletes what the first try left', async () => {
    server.use(http.post(BUCKET, () => fromBucket(403), { once: true }));
    const { add, user } = await open();
    await add(jpeg());

    await user.click(await screen.findByRole('button', { name: 'Try temple.jpg again' }));

    expect(await screen.findByText('Getting it ready')).toBeVisible();
    expect(asked).toMatchObject({ sent: 1, deleted: [uuid(1)] });
  });

  it("shows the API's reason", async () => {
    server.use(http.post(createPhotoUpload.path, () => problem(409, 'PHOTO_LIMIT_REACHED')));
    const { add } = await open();
    await add(jpeg());

    expect(await screen.findByText(/as many photos as a demo account can/)).toBeVisible();
  });

  it('says when a photo could not be read', async () => {
    const { add } = await open();
    await add(jpeg());
    await screen.findByText('Getting it ready');

    statuses.set(uuid(1), { status: 'failed' });
    await nextLook();

    expect(await screen.findByText(/couldn’t open this photo/)).toBeVisible();
    expect(screen.getByText('0 of 1 photos ready, 1 didn’t work')).toBeVisible();
  });

  it('gives up after ten minutes, and can send the photo again', async () => {
    const { add } = await open();
    await add(jpeg());
    await screen.findByText('Getting it ready');

    await act(() => vi.advanceTimersByTimeAsync(10 * 60 * 1000 + 4000));

    expect(await screen.findByText(/takes too long/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try temple.jpg again' })).toBeVisible();
  });

  it('sends three at a time', async () => {
    const waiting: (() => void)[] = [];
    server.use(
      http.post(BUCKET, async () => {
        await new Promise<void>((resolve) => waiting.push(resolve));

        return fromBucket(204);
      }),
    );
    const { add } = await open();
    await add(...[1, 2, 3, 4, 5].map((number) => jpeg(`${String(number)}.jpg`)));

    await waitFor(() => {
      expect(waiting).toHaveLength(3);
    });
    expect(screen.getAllByText('Waiting')).toHaveLength(2);

    waiting[0]?.();
    await waitFor(() => {
      expect(waiting).toHaveLength(4);
    });
    for (const finish of waiting) finish();
  });

  it('waits while there is no connection, and goes on after', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { add } = await open();
    await add(jpeg());

    expect(screen.getByText(/You’re offline/)).toBeVisible();
    expect(screen.getByText('Waiting')).toBeVisible();

    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(await screen.findByText('Getting it ready')).toBeVisible();
  });

  it('removes a photo, also from the server', async () => {
    const { add, user } = await open();
    await add(jpeg());
    await screen.findByText('Getting it ready');

    await user.click(screen.getByRole('button', { name: 'Remove temple.jpg' }));

    expect(screen.queryByText('temple.jpg')).toBeNull();
    await waitFor(() => {
      expect(asked.deleted).toEqual([uuid(1)]);
    });
  });

  it('takes only as many as fit, and says so', async () => {
    const { add } = await open(1);
    await add(jpeg('1.jpg'), jpeg('2.jpg'));

    expect(screen.getByText(/Only 1 more fits here/)).toBeVisible();
    expect(
      within(screen.getByRole('list', { name: 'Your photos' })).getAllByRole('listitem'),
    ).toHaveLength(1);
  });

  it('takes none when there is no room left', async () => {
    await open(0);

    expect(screen.getByLabelText(/add photos/i, { selector: 'input' })).toBeDisabled();
    expect(screen.getByText('No more photos fit here.')).toBeVisible();
  });
});
