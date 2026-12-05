--
-- PostgreSQL database dump
--

\restrict wRIfolyIifQbiGvDBbXcaG4myJwdwA8cEGQsKUOr0QnEbCFlW174bf8Tl4soAuq

-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: jenis_transaksi; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.jenis_transaksi AS ENUM (
    'masuk',
    'keluar'
);


--
-- Name: status_transaksi; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.status_transaksi AS ENUM (
    'tercatat',
    'perlu_dicek',
    'dibatalkan'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: konfigurasi; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.konfigurasi (
    id integer DEFAULT 1 NOT NULL,
    saldo_awal numeric(12,2) DEFAULT 2780000.00 NOT NULL
);


--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id integer NOT NULL,
    tanggal date NOT NULL,
    jam character varying(10) NOT NULL,
    pesan_asli text,
    keterangan text,
    kategori character varying(100) NOT NULL,
    jenis public.jenis_transaksi NOT NULL,
    nominal numeric(12,2) NOT NULL,
    uang_dari character varying(50),
    dipakai_untuk character varying(50),
    metode_bayar character varying(50),
    status public.status_transaksi DEFAULT 'tercatat'::public.status_transaksi,
    bacaan_bot text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;


--
-- Name: transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions ALTER COLUMN id SET DEFAULT nextval('public.transactions_id_seq'::regclass);


--
-- Data for Name: konfigurasi; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.konfigurasi (id, saldo_awal) VALUES (1, 2780000.00);


--
-- Data for Name: transactions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (1, '2026-11-01', '10:00', 'jual tas sulam tumpar 1 transfer 2jt3', 'Jual tas sulam tumpar 1, transfer', 'Penjualan', 'masuk', 2300000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (2, '2026-11-01', '15:00', 'beli kain doyo 580rb', 'Beli kain doyo', 'Bahan baku', 'keluar', 580000.00, 'kas_usaha', 'usaha', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (3, '2026-11-02', '09:30', 'jual tas doyo 1 transfer 1jt5', 'Jual tas doyo 1, transfer', 'Penjualan', 'masuk', 1500000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (4, '2026-11-02', '13:00', 'bayar upah penenun 500rb', 'Upah penenun', 'Upah pengrajin', 'keluar', 500000.00, 'kas_usaha', 'usaha', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (5, '2026-11-03', '10:00', 'jual dompet 2 transfer 1jt', 'Jual dompet 2, transfer', 'Penjualan', 'masuk', 1000000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (6, '2026-11-03', '14:00', 'beli kain tenun doyo 1jt4', 'Beli kain tenun doyo', 'Bahan baku', 'keluar', 1400000.00, 'kas_usaha', 'usaha', 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (7, '2026-11-04', '09:00', 'beli manik dan benang emas 760rb', 'Beli manik dan benang emas', 'Bahan baku', 'keluar', 760000.00, 'kas_usaha', 'usaha', 'Tunai', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (8, '2026-11-04', '11:00', 'bayar upah finishing 290rb', 'Upah finishing', 'Upah pengrajin', 'keluar', 290000.00, 'kas_usaha', 'usaha', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (9, '2026-11-04', '15:00', 'ongkir kirim pesanan Bali 300rb', 'Ongkir kirim pesanan Bali', 'Ongkir', 'keluar', 300000.00, 'kas_usaha', 'usaha', 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (10, '2026-11-05', '08:40', 'pake uang pribadi beli pewarna alam 2 kg 320rb', 'Beli pewarna alam 2 kg', 'Bahan baku', 'keluar', 320000.00, 'uang_pribadi', 'usaha', 'Tunai', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (11, '2026-11-05', '13:00', 'bayar upah penyulam Kubar 400rb', 'Upah penyulam Kubar', 'Upah pengrajin', 'keluar', 400000.00, 'kas_usaha', 'usaha', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (12, '2026-11-06', '09:30', 'pake uang usaha buat bayar listrik rumah 300rb', 'Bayar listrik rumah', 'Keperluan pribadi', 'keluar', 300000.00, 'kas_usaha', 'pribadi', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (13, '2026-11-06', '14:00', 'jual pouch 2 transfer 1jt4', 'Jual pouch 2, transfer', 'Penjualan', 'masuk', 1400000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (14, '2026-11-07', '11:05', 'jual tas doyo 1 lunas transfer 2jt3', 'Jual tas doyo 1, transfer', 'Penjualan', 'masuk', 2300000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (15, '2026-11-07', '16:20', 'ongkir kirim pesanan Jepang 450rb', 'Ongkir kirim pesanan Jepang', 'Ongkir', 'keluar', 450000.00, 'kas_usaha', 'usaha', 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (16, '2026-11-08', '08:30', 'beli box kemasan 200rb', 'Beli box kemasan', 'Kemasan', 'keluar', 200000.00, 'kas_usaha', 'usaha', NULL, 'dibatalkan', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (17, '2026-11-08', '09:05', 'bayar sesuatu 50', 'Bayar sesuatu 50', 'Lainnya', 'keluar', 50.00, 'kas_usaha', 'usaha', NULL, 'perlu_dicek', 'Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?', '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (18, '2026-11-08', '15:10', 'Hari ini beli benang 150 ribu', 'Beli benang', 'Bahan baku', 'keluar', 150000.00, 'kas_usaha', 'usaha', NULL, 'tercatat', NULL, '2026-11-16 06:18:43');
INSERT INTO public.transactions (id, tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot, created_at) VALUES (19, '2026-11-09', '10:42', 'jual pouch 1 transfer 700rb', 'Jual pouch 1, transfer', 'Penjualan', 'masuk', 700000.00, NULL, NULL, 'Transfer', 'tercatat', NULL, '2026-11-16 06:18:43');


--
-- Name: transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.transactions_id_seq', 19, true);


--
-- Name: konfigurasi konfigurasi_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.konfigurasi
    ADD CONSTRAINT konfigurasi_pkey PRIMARY KEY (id);


--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- PostgreSQL database dump complete
--

\unrestrict wRIfolyIifQbiGvDBbXcaG4myJwdwA8cEGQsKUOr0QnEbCFlW174bf8Tl4soAuq

