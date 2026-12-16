import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service';
import { BasicDataModule } from '../src/modules/basic-data/basic-data.module';

const actor = {
  id: 1,
  employee_no: 'safety',
  real_name: '安全员',
  role_id: 3,
  role_code: 'SAFETY_MANAGER',
  role_name: '安全管理员',
  status: 1,
  created_at: new Date(),
  updated_at: new Date(),
};

describe.each(['work-types', 'work-locations'])('%s API', (resource) => {
  let app: INestApplication<App>;
  let token: string;
  const item = {
    id: 2,
    name: 'test',
    description: null,
    status: 1,
    created_at: new Date(),
    updated_at: new Date(),
  };
  const execute = jest.fn();
  const connection = { execute: jest.fn() };
  const transaction = jest.fn(
    (work: (c: typeof connection) => Promise<unknown>) => work(connection),
  );

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'basic-test-secret' })],
        }),
        BasicDataModule,
      ],
    })
      .overrideProvider(DatabaseService)
      .useValue({ execute, transaction })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 1 });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    execute.mockImplementation((sql: string) => {
      if (sql.includes('FROM users')) return [actor];
      if (sql.includes('COUNT')) return [{ total: 1 }];
      return [item];
    });
    connection.execute.mockImplementation((sql: string) => {
      if (sql.includes('FROM users')) return [[actor]];
      if (sql.startsWith('INSERT')) return [{ insertId: 2 }];
      return [[item]];
    });
  });

  afterAll(async () => {
    await app.close();
  });
  const call = (method: 'get' | 'post' | 'patch' | 'delete', suffix = '') =>
    request(app.getHttpServer())
      [method](`/api/${resource}${suffix}`)
      .set('Authorization', `Bearer ${token}`);

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get(`/api/${resource}`).expect(401);
  });

  it.each(['ADMIN', 'WORKER', 'APPROVER'])(
    'rejects maintenance by %s',
    async (role) => {
      execute.mockResolvedValue([{ ...actor, role_code: role }]);
      await call('get').expect(403);
    },
  );

  it.each(['WORKER', 'APPROVER', 'SAFETY_MANAGER'])(
    'allows options for %s',
    async (role) => {
      execute.mockImplementation((sql: string) =>
        sql.includes('FROM users')
          ? [{ ...actor, role_code: role }]
          : [{ id: 2, name: 'test' }],
      );
      await call('get', '/options').expect(200);
      expect(execute).toHaveBeenCalledWith(
        expect.stringContaining('WHERE status = 1 ORDER BY id ASC'),
        [],
      );
    },
  );

  it('excludes admin from options', async () => {
    execute.mockResolvedValue([{ ...actor, role_code: 'ADMIN' }]);
    await call('get', '/options').expect(403);
  });

  it('paginates and treats wildcard characters literally', async () => {
    const response = await call(
      'get',
      '?page=2&pageSize=5&status=0&keyword=%25_',
    ).expect(200);
    expect(response.body).toMatchObject({
      code: 'OK',
      data: { page: 2, pageSize: 5, total: 1 },
    });
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining('LIMIT ? OFFSET ?'),
      ['%!%!_%', 0, 5, 5],
    );
  });

  it.each(['?page=1.5', '?pageSize=101', '?status=2', '?unknown=x'])(
    'rejects query %s',
    async (query) => {
      await call('get', query).expect(400);
    },
  );

  it.each([
    { name: ' ' },
    { name: 'x', status: 0 },
    { name: null },
    { name: 'x', description: '' },
  ])('rejects create %j', async (dto) => {
    await call('post').send(dto).expect(400);
  });

  it('creates default enabled record', async () => {
    await call('post').send({ name: 'test' }).expect(201);
  });

  it('clears description and disables', async () => {
    await call('patch', '/2')
      .send({ description: null, status: 0 })
      .expect(200);
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('description = ?, status = ?'),
      [null, 0, 2],
    );
  });

  it.each([{}, { status: null }, { status: '0' }, { name: null }, { id: 2 }])(
    'rejects patch %j',
    async (dto) => {
      await call('patch', '/2').send(dto).expect(400);
    },
  );

  it('maps referenced deletion to IN_USE', async () => {
    connection.execute.mockImplementation((sql: string) => {
      if (sql.startsWith('DELETE'))
        return Promise.reject(
          Object.assign(new Error('referenced'), {
            code: 'ER_ROW_IS_REFERENCED_2',
          }),
        );
      return [sql.includes('FROM users') ? [actor] : [item]];
    });
    const response = await call('delete', '/2').expect(409);
    expect(response.body).toMatchObject({ code: 'IN_USE', data: null });
  });

  it('deletes with null response', async () => {
    const response = await call('delete', '/2').expect(200);
    expect(response.body as unknown).toMatchObject({ data: null });
  });
});
